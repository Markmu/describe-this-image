import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { lockOwner, transaction } from "./db";
import { BillingError } from "./errors";
import { ACCOUNT_DAILY_CREDITS, ACCOUNT_WELCOME_CREDITS, GUEST_FREE_CREDITS, CREDITS_PER_IMAGE } from "../plans";
import { assertOperationalAccess } from "../admin/identity";
import type { ImageOutputs } from "../image-input";

export type UsageIdentity = { userId?: string; guestId?: string; guestSource?: string };
export type UsageStatus = {
  dailyRemaining: number; remaining: number; freeRemaining: number; paidRemaining: number;
  /** Active paid subscription (plan status only; it grants no feature access). */
  isPro: boolean;
  /** Whether this identity may submit batch requests: any signed-in account, whatever its plan or balance. */
  canBatch: boolean; freeAllowance: number; resetsAt: string | null;
};

// Historical daily grants used a different denomination. Only this series is spendable.
export const dailyGrantSql = "(g.kind='daily' AND g.id LIKE 'utc-day:%')";
const budgetKey = "'utc-day:' || to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')";

function dailyLimit() {
  const limit = Number(process.env.DAILY_FREE_IMAGE_LIMIT ?? 1000);
  return Number.isSafeInteger(limit) && limit >= 0 && limit <= 2147483647 ? limit : 0;
}

function hasCapacitySql() {
  return `COALESCE((SELECT hits FROM request_limits WHERE bucket=${budgetKey}),0) < ${dailyLimit()}`;
}

export function availableDailySql() {
  return `(${dailyGrantSql} AND ${hasCapacitySql()})`;
}

// Count attempts, including failed inference. Roll back the entire reservation on a race.
async function claimDailyBudget(db: PoolClient) {
  const result = await db.query(`INSERT INTO request_limits(bucket,window_start,hits)
    SELECT ${budgetKey},now(),1 WHERE $1::int > 0
    ON CONFLICT(bucket) DO UPDATE SET hits=request_limits.hits+1
    WHERE request_limits.hits < $1 RETURNING hits`, [dailyLimit()]);
  if (!result.rowCount) throw new BillingError("RATE_LIMITED", "Daily free capacity reached. Refresh your balance.", 429);
}

function owner(identity: UsageIdentity) {
  const id = identity.userId || identity.guestId;
  if (!id || id.length > 256 || Boolean(identity.userId) === Boolean(identity.guestId)) {
    throw new BillingError("INVALID_IDENTITY", "A verified user or guest identity is required.", 401);
  }
  if (identity.guestId && !/^[0-9a-f]{64}$/.test(identity.guestSource ?? "")) {
    throw new BillingError("INVALID_IDENTITY", "A verified guest source is required.", 401);
  }
  return `${identity.userId ? "user" : "guest"}:${id}`;
}

export async function grantCredits(db: PoolClient, input: {
  id: string; ownerId: string; kind: string; amount: number;
  startsAt: Date; expiresAt?: Date | null; paymentId?: string;
}) {
  const inserted = await db.query(`INSERT INTO credit_grants
    (id,owner_id,kind,amount,remaining,starts_at,expires_at,payment_id)
    VALUES ($1,$2,$3,$4,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING RETURNING id`,
  [input.id,input.ownerId,input.kind,input.amount,input.startsAt,input.expiresAt ?? null,input.paymentId ?? null]);
  if (inserted.rowCount) await db.query(`INSERT INTO credit_ledger(grant_id,reference_id,kind,delta)
    VALUES ($1,$1,'grant',$2)`, [input.id,input.amount]);
}

async function ensureFreeGrant(db: PoolClient, identity: UsageIdentity, ownerId: string) {
  if (identity.guestId) {
    const existing = await db.query("SELECT 1 FROM guest_allowance_claims WHERE owner_id=$1", [ownerId]);
    if (!existing.rowCount) {
      const claimed = await db.query(`INSERT INTO guest_allowance_claims(source_key,owner_id) VALUES($1,$2)
        ON CONFLICT(source_key) DO NOTHING RETURNING owner_id`, [identity.guestSource, ownerId]);
      // An existing cookie keeps its recorded balance; a fresh identity receives no new grant.
      if (!claimed.rowCount) return;
    }
  }
  const { rows: [clock] } = await db.query(identity.userId
    ? `SELECT now() AS now, ${hasCapacitySql()} AS capacity`
    : "SELECT now() AS now");
  const now = new Date(clock.now);
  const kind = identity.userId ? "welcome" : "guest";
  const id = `${kind}:${ownerId}`;
  const amount = identity.userId ? ACCOUNT_WELCOME_CREDITS : GUEST_FREE_CREDITS;
  await grantCredits(db, { id, ownerId, kind, amount, startsAt: now });

  // Upgrade the original grant once. Keep spent credits and pending refunds intact.
  const previousAmount = identity.userId ? 20 : 10;
  await db.query(`WITH upgraded AS (
      UPDATE credit_grants SET amount=$2, remaining=remaining+($2::int-$3::int)
      WHERE id=$1 AND owner_id=$4 AND kind=$5 AND amount=$3 AND NOT revoked
      RETURNING id
    )
    INSERT INTO credit_ledger(grant_id,reference_id,kind,delta)
    SELECT id,'free-upgrade:' || id,'grant',$2-$3 FROM upgraded`,
    [id, amount, previousAmount, ownerId, kind]);
  if (!identity.userId) return null;
  const date = now.toISOString().slice(0, 10);
  const startsAt = new Date(date + "T00:00:00Z");
  const expiresAt = new Date(startsAt.getTime() + 86400000);
  if (!clock.capacity) return expiresAt.toISOString();
  await grantCredits(db, {
    id: `utc-day:${date}:${ownerId}`, ownerId, kind: "daily",
    amount: ACCOUNT_DAILY_CREDITS, startsAt, expiresAt,
  });
  return expiresAt.toISOString();
}

async function statusInTransaction(db: PoolClient, identity: UsageIdentity, ownerId: string): Promise<UsageStatus> {
  const resetsAt = await ensureFreeGrant(db,identity,ownerId);
  const { rows: [balance] } = await db.query(`SELECT
    COALESCE(sum(remaining) FILTER (WHERE kind IN ('welcome','guest','daily')),0)::int AS free,
    COALESCE(sum(remaining) FILTER (WHERE kind='daily'),0)::int AS daily,
    COALESCE(sum(remaining) FILTER (WHERE kind IN ('purchase','subscription','compensation')),0)::int AS paid
    FROM credit_grants g WHERE owner_id=$1 AND NOT revoked AND starts_at <= now()
    AND (kind IN ('welcome','guest','purchase','subscription','compensation') OR ${availableDailySql()})
    AND (expires_at IS NULL OR expires_at > now())`, [ownerId]);
  const { rows: [pro] } = await db.query(`SELECT EXISTS(SELECT 1 FROM billing_subscriptions
    WHERE user_id=$1 AND paid_through > now() AND status IN ('active','canceled','scheduled_cancel')) AS active`, [identity.userId ?? ""]);
  return { remaining: balance.free + balance.paid, freeRemaining: balance.free, paidRemaining: balance.paid,
    isPro: pro.active, canBatch: Boolean(identity.userId),
    freeAllowance: identity.userId ? ACCOUNT_WELCOME_CREDITS + ACCOUNT_DAILY_CREDITS : GUEST_FREE_CREDITS,
    dailyRemaining: balance.daily, resetsAt: resetsAt ?? null };
}

export async function getUsageStatus(identity: UsageIdentity): Promise<UsageStatus> {
  const ownerId = owner(identity);
  return transaction(async db => {
    await lockOwner(db,ownerId);
    return statusInTransaction(db,identity,ownerId);
  });
}

export async function reserveUsage(input: UsageIdentity & { requestId: string; batch: boolean; units?: number }) {
  const ownerId = owner(input);
  const units = input.units ?? 1;
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(input.requestId) || !Number.isSafeInteger(units) || units < 1 || units > 20 || (!input.batch && units !== 1)) {
    throw new BillingError("INVALID_USAGE", "Invalid usage request.", 400);
  }
  const credits = units * CREDITS_PER_IMAGE;
  return transaction(async db => {
    await lockOwner(db,ownerId);
    await assertOperationalAccess(db, input.userId, "generation");
    const existing = await db.query("SELECT id FROM usage_reservations WHERE owner_id=$1 AND request_id=$2", [ownerId,input.requestId]);
    // The caller must never run the model twice against the same reservation.
    if (existing.rowCount) throw new BillingError("REQUEST_ALREADY_USED", "This request has already been submitted. Use a new request ID.", 409);
    const status = await statusInTransaction(db,input,ownerId);
    // Batches need a signed-in account, never a subscription: welcome, daily, Starter and Pro credits all pay for them.
    if (input.batch && !status.canBatch) throw new BillingError("LOGIN_REQUIRED", "Sign in with Google to use batch processing.", 401);
    if (status.remaining < credits) throw new BillingError("QUOTA_EXCEEDED", input.guestId
      ? "The guest trial for this connection has been used. Sign in with Google for welcome credits."
      : "You have insufficient credits for this request.", 429);
    if (status.dailyRemaining) await claimDailyBudget(db);
    const reservationId = randomUUID();
    await db.query(`INSERT INTO usage_reservations (id,owner_id,request_id,units,batch,status,credits_per_image)
      VALUES ($1,$2,$3,$4,$5,'reserved',$6)`, [reservationId,ownerId,input.requestId,units,input.batch,CREDITS_PER_IMAGE]);
    const { rows } = await db.query(`SELECT id,remaining FROM credit_grants g
      WHERE owner_id=$1 AND NOT revoked AND starts_at <= now() AND remaining > 0
      AND (kind IN ('welcome','guest','purchase','subscription','compensation') OR ($2 AND ${dailyGrantSql}))
      AND (expires_at IS NULL OR expires_at > now())
      ORDER BY CASE WHEN kind='daily' THEN 0 WHEN kind IN ('welcome','guest') THEN 1 ELSE 2 END,
      expires_at ASC NULLS LAST, starts_at, id FOR UPDATE`, [ownerId,status.dailyRemaining > 0]);
    let needed = credits;
    for (const grant of rows) {
      const take = Math.min(needed,grant.remaining);
      await db.query("UPDATE credit_grants SET remaining=remaining-$2 WHERE id=$1", [grant.id,take]);
      await db.query("INSERT INTO usage_allocations VALUES ($1,$2,$3)", [reservationId,grant.id,take]);
      await db.query("INSERT INTO credit_ledger(grant_id,reference_id,kind,delta) VALUES ($1,$2,'reserve',$3)", [grant.id,reservationId,-take]);
      needed -= take;
      if (!needed) break;
    }
    if (needed) throw new BillingError("QUOTA_EXCEEDED", "Please refresh your credit balance.", 429);
    return { reservationId, remaining: status.remaining - credits };
  });
}

export async function settleUsageInTransaction(db: PoolClient, reservationId: string, refund: boolean) {
  if (!/^[0-9a-f-]{36}$/i.test(reservationId)) throw new BillingError("INVALID_USAGE", "Invalid reservation.",400);
    const { rows: [lookup] } = await db.query("SELECT owner_id FROM usage_reservations WHERE id=$1", [reservationId]);
    if (!lookup) throw new BillingError("RESERVATION_NOT_FOUND", "Usage reservation was not found.",404);
    await lockOwner(db,lookup.owner_id);
    const { rows: [reservation] } = await db.query("SELECT status,credits_per_image FROM usage_reservations WHERE id=$1 FOR UPDATE", [reservationId]);
    const target = refund ? "refunded" : "completed";
    if (reservation.status === target) return;
    if (reservation.status !== "reserved") throw new BillingError("USAGE_ALREADY_SETTLED", "Usage reservation was settled.",409);
    if (refund) {
      const { rows } = await db.query("SELECT grant_id,amount FROM usage_allocations WHERE reservation_id=$1 ORDER BY grant_id", [reservationId]);
      for (const row of rows) {
        const { rows: [grant] } = await db.query("SELECT kind FROM credit_grants WHERE id=$1",[row.grant_id]);
        const amount = row.amount * (reservation.credits_per_image === 1 && ['guest','welcome'].includes(grant.kind) ? CREDITS_PER_IMAGE : 1);
        const restored = await db.query("UPDATE credit_grants SET remaining=remaining+$2 WHERE id=$1 AND NOT revoked RETURNING id", [row.grant_id,amount]);
        if (restored.rowCount) await db.query("INSERT INTO credit_ledger(grant_id,reference_id,kind,delta) VALUES ($1,$2,'refund',$3)", [row.grant_id,reservationId,amount]);
      }
    }
    await db.query("UPDATE usage_reservations SET status=$2 WHERE id=$1", [reservationId,target]);
}

export const completeUsage = (reservationId: string, description?: { language: string; outputs: ImageOutputs }) => transaction(async db => {
  await settleUsageInTransaction(db, reservationId, false);
  if (description) {
    // History and the charge commit together. A storage failure leaves the reservation refundable.
    await db.query(`INSERT INTO description_history(id,owner_id,language,batch,outputs,created_at)
      SELECT id,owner_id,$2,batch,$3::jsonb,created_at FROM usage_reservations WHERE id=$1
      ON CONFLICT(id) DO NOTHING`, [reservationId,description.language,JSON.stringify(description.outputs)]);
  }
});
export const refundUsage = (reservationId: string) => transaction(db => settleUsageInTransaction(db, reservationId, true));

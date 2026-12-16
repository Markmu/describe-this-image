import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { PoolClient } from "pg";
import { getBillingPool, transaction } from "../billing/db";
import { BillingError } from "../billing/errors";
import { getUsageStatus, type UsageStatus } from "../billing/usage";
import { HttpError } from "../http";
import { identitySecret } from "../request-source";
import { locales } from "../i18n/routes";
import { CREDITS_PER_IMAGE } from "../plans";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, type ImageOutputs } from "../image-input";
import { generationReady } from "../image-description";
import { EXTENSION_ID_PATTERN, EXTENSION_MAX_BATCH } from "./constants";

// Shared by the extension API routes and the website authorization page.
export { EXTENSION_ID_PATTERN, EXTENSION_MAX_BATCH };
export const MAX_GRANTS_PER_USER = 20;
const ACCESS_TTL_SECONDS = 900;
const ACCESS_TTL_MS = ACCESS_TTL_SECONDS * 1000;
const GRANT_TTL_MS = 30 * 86400_000;
const CODE_TTL_MS = 5 * 60_000;
const INVALID = () => new BillingError("LOGIN_REQUIRED", "Sign in to the extension from the website.", 401);

export type ExtensionIdentity = { userId: string; grantId: string; clientId: string };
export type ExtensionGrant = {
  id: string; clientId: string | null; label: string | null; createdAt: string;
  lastUsedAt: string | null; expiresAt: string; revokedAt: string | null;
};

const digest = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const newSecret = () => randomBytes(32).toString("base64url");

/**
 * Allowlist of extension build IDs from CHROME_EXTENSION_IDS (comma-separated, no built-in default).
 * It is env-only so the API fails closed: unset or empty returns 503 EXTENSION_NOT_CONFIGURED.
 * The Chrome Web Store build (pack --store, no manifest key) has a store-assigned ID and the
 * unpacked/test package keeps its key-pinned ID; list both so store users and local installs work.
 */
function allowedClients() {
  return (process.env.CHROME_EXTENSION_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean);
}

export function isAllowedExtension(id: unknown): id is string {
  return typeof id === "string" && EXTENSION_ID_PATTERN.test(id) && allowedClients().includes(id);
}

/** Only allowlisted extension builds may call the extension API. Fails closed. */
export function extensionClientId(request: Request): string {
  const allowed = allowedClients();
  if (!allowed.length) throw new HttpError(503, "The extension API is not configured on this site.", "EXTENSION_NOT_CONFIGURED");
  const match = /^chrome-extension:\/\/([a-p]{32})$/.exec(request.headers.get("origin") ?? "");
  if (!match || !allowed.includes(match[1])) throw new HttpError(403, "This client may not use the extension API.", "EXTENSION_ORIGIN_REJECTED");
  return match[1];
}

function sign(payload: string) {
  return createHmac("sha256", identitySecret()).update(`extension-access:${payload}`).digest("base64url");
}

export function issueAccessToken(grantId: string, userId: string, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ g: grantId, u: userId, exp: now + ACCESS_TTL_MS })).toString("base64url");
  return { accessToken: `${payload}.${sign(payload)}`, expiresIn: ACCESS_TTL_SECONDS };
}

export function verifyAccessToken(token: string, now = Date.now()) {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra || payload.length > 2048) throw INVALID();
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw INVALID();
  let claims: { g?: unknown; u?: unknown; exp?: unknown };
  try { claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { throw INVALID(); }
  if (typeof claims.g !== "string" || !/^[0-9a-f-]{36}$/.test(claims.g) || typeof claims.u !== "string" || !claims.u || claims.u.length > 256) throw INVALID();
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp)) throw INVALID();
  if (claims.exp <= now) throw new BillingError("SESSION_EXPIRED", "The extension session expired. Sign in again.", 401);
  return { grantId: claims.g, userId: claims.u };
}

async function activeGrant(grantId: string, userId: string, clientId: string) {
  const { rows: [grant] } = await getBillingPool().query(
    "SELECT id,user_id,client_id,expires_at,revoked_at FROM extension_grants WHERE id=$1", [grantId]);
  if (!grant || grant.user_id !== userId || (grant.client_id && grant.client_id !== clientId)) throw INVALID();
  if (grant.revoked_at) throw new BillingError("SESSION_REVOKED", "This extension sign-in was revoked. Sign in again.", 401);
  if (new Date(grant.expires_at).getTime() <= Date.now()) throw new BillingError("SESSION_EXPIRED", "The extension sign-in expired. Sign in again.", 401);
  return grant;
}

/** Resolve the bearer access token of an extension request into a user and an active grant. */
export async function extensionIdentity(request: Request): Promise<ExtensionIdentity> {
  const clientId = extensionClientId(request);
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw INVALID();
  const claims = verifyAccessToken(token);
  await activeGrant(claims.grantId, claims.userId, clientId);
  // Usage metadata only; a failure here must not block the request.
  getBillingPool().query("UPDATE extension_grants SET last_used_at=now() WHERE id=$1 AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')", [claims.grantId]).catch(() => {});
  return { userId: claims.userId, grantId: claims.grantId, clientId };
}

/** Creates a grant and a single-use code for the signed-in website user. */
export async function createExtensionGrant(userId: string, clientId: string | null, label: string | null = null) {
  if (!userId || userId.length > 256) throw new BillingError("LOGIN_REQUIRED", "Sign in to authorize the extension.", 401);
  if (clientId !== null && !EXTENSION_ID_PATTERN.test(clientId)) throw new BillingError("INVALID_CLIENT", "Unknown extension client.", 400);
  const id = randomUUID();
  const code = newSecret();
  await transaction(async db => {
    const { rows: [count] } = await db.query("SELECT count(*)::int AS n FROM extension_grants WHERE user_id=$1 AND revoked_at IS NULL", [userId]);
    // Keep the per-account list bounded by dropping the oldest unused authorizations.
    if (count.n >= MAX_GRANTS_PER_USER) {
      await db.query(`UPDATE extension_grants SET revoked_at=now() WHERE id IN (
        SELECT id FROM extension_grants WHERE user_id=$1 AND revoked_at IS NULL ORDER BY last_used_at NULLS FIRST, created_at LIMIT $2)`,
      [userId, count.n - MAX_GRANTS_PER_USER + 1]);
    }
    await db.query(`INSERT INTO extension_grants(id,user_id,client_id,label,expires_at) VALUES($1,$2,$3,$4,$5)`,
      [id, userId, clientId, label?.slice(0, 120) ?? null, new Date(Date.now() + GRANT_TTL_MS)]);
    await db.query("INSERT INTO extension_codes(code_hash,grant_id,client_id,expires_at) VALUES($1,$2,$3,$4)",
      [digest(code), id, clientId, new Date(Date.now() + CODE_TTL_MS)]);
  });
  return { id, code };
}

// `previousHash` is the hash being replaced; it stays valid for a short grace window so a
// lost refresh response does not sign the extension out.
async function rotate(db: PoolClient, grantId: string, previousHash: string | null, refreshToken: string) {
  await db.query("UPDATE extension_grants SET token_hash=$2, previous_hash=$3, rotated_at=now() WHERE id=$1", [grantId, digest(refreshToken), previousHash]);
}

export async function exchangeExtensionCode(code: unknown, clientId: string) {
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code)) throw new BillingError("INVALID_CODE", "This authorization code is invalid or expired. Authorize the extension again.", 400);
  const refreshToken = newSecret();
  const issued = await transaction(async db => {
    const { rows: [row] } = await db.query(`SELECT c.grant_id, c.client_id, g.user_id, g.token_hash FROM extension_codes c
      JOIN extension_grants g ON g.id=c.grant_id WHERE c.code_hash=$1 AND c.used_at IS NULL AND c.expires_at > now() AND g.revoked_at IS NULL
      FOR UPDATE OF c, g`, [digest(code)]);
    if (!row || (row.client_id && row.client_id !== clientId)) throw new BillingError("INVALID_CODE", "This authorization code is invalid or expired. Authorize the extension again.", 400);
    await db.query("UPDATE extension_codes SET used_at=now() WHERE code_hash=$1", [digest(code)]);
    await rotate(db, row.grant_id, row.token_hash, refreshToken);
    return { grantId: row.grant_id as string, userId: row.user_id as string };
  });
  return { ...issued, ...issueAccessToken(issued.grantId, issued.userId), refreshToken };
}

export async function refreshExtensionGrant(token: unknown, clientId: string) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw INVALID();
  const refreshToken = newSecret();
  const issued = await transaction(async db => {
    const { rows: [row] } = await db.query(`SELECT id, user_id, client_id, expires_at, revoked_at, rotated_at, token_hash,
        (token_hash=$1) AS current, (previous_hash=$1 AND rotated_at > now() - interval '60 seconds') AS previous
      FROM extension_grants WHERE token_hash=$1 OR previous_hash=$1 FOR UPDATE`, [digest(token)]);
    if (!row || !(row.current || row.previous) || (row.client_id && row.client_id !== clientId)) throw INVALID();
    if (row.revoked_at) throw new BillingError("SESSION_REVOKED", "This extension sign-in was revoked. Sign in again.", 401);
    if (new Date(row.expires_at).getTime() <= Date.now()) throw new BillingError("SESSION_EXPIRED", "The extension sign-in expired. Sign in again.", 401);
    await rotate(db, row.id, row.current ? row.token_hash : null, refreshToken);
    return { grantId: row.id as string, userId: row.user_id as string };
  });
  return { ...issued, ...issueAccessToken(issued.grantId, issued.userId), refreshToken };
}

export async function revokeExtensionGrant(grantId: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/.test(grantId)) throw new BillingError("INVALID_GRANT", "Unknown extension sign-in.", 400);
  const { rowCount } = await getBillingPool().query(
    "UPDATE extension_grants SET revoked_at=now() WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL", [grantId, userId]);
  if (!rowCount) throw new BillingError("GRANT_NOT_FOUND", "This extension sign-in is not active.", 404);
}

export async function listExtensionGrants(userId: string): Promise<ExtensionGrant[]> {
  const { rows } = await getBillingPool().query<Omit<ExtensionGrant, "createdAt" | "lastUsedAt" | "expiresAt" | "revokedAt"> & {
    createdAt: Date; lastUsedAt: Date | null; expiresAt: Date; revokedAt: Date | null;
  }>(`SELECT id::text, client_id AS "clientId", label, created_at AS "createdAt", last_used_at AS "lastUsedAt",
      expires_at AS "expiresAt", revoked_at AS "revokedAt" FROM extension_grants WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`, [userId]);
  return rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString(), lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt.toISOString(), revokedAt: row.revokedAt?.toISOString() ?? null }));
}

export function extensionLimits() {
  return { maxBatch: EXTENSION_MAX_BATCH, maxImageBytes: MAX_IMAGE_BYTES, imageTypes: IMAGE_TYPES,
    creditsPerImage: CREDITS_PER_IMAGE, maxQuestionLength: 500 };
}

/** Account snapshot for the side panel header: balance and Pro status come from the usage service. */
export async function extensionAccount(userId: string) {
  const { rows: [user] } = await getBillingPool().query("SELECT name,email FROM app_users WHERE id=$1", [userId]);
  const usage: UsageStatus = await getUsageStatus({ userId });
  return {
    account: { name: user?.name ?? null, email: user?.email ?? null },
    usage,
    limits: extensionLimits(),
    languages: Object.values(locales).map(locale => locale.output),
    generationAvailable: generationReady(),
  };
}

/** Estimated charge before generation. Any signed-in account may batch, whatever its plan; `sufficient` depends
 * only on the remaining balance. `batch` is still validated and returned through `canBatch` for older clients. */
export async function estimateExtension(userId: string, count: unknown, batch: unknown) {
  if (!Number.isSafeInteger(count) || (count as number) < 1 || (count as number) > EXTENSION_MAX_BATCH || typeof batch !== "boolean") {
    throw new BillingError("INVALID_ESTIMATE", "Choose between 1 and 50 images.", 400);
  }
  const usage = await getUsageStatus({ userId });
  const credits = (count as number) * CREDITS_PER_IMAGE;
  return { credits, creditsPerImage: CREDITS_PER_IMAGE, remaining: usage.remaining, isPro: usage.isPro, canBatch: usage.canBatch,
    sufficient: usage.remaining >= credits };
}

/**
 * Idempotent replay for retried generation requests. The client's idempotency key is the
 * usage reservation's request_id, so a retry never reserves credits twice: a completed
 * request returns its stored result, an in-flight one is reported, and a refunded one
 * requires a new key before the client may try again.
 */
export async function replayReservation(userId: string, requestId: string) {
  const { rows: [row] } = await getBillingPool().query<{ id: string; status: string; language: string | null; outputs: ImageOutputs | null }>(
    `SELECT r.id, r.status, h.language, h.outputs FROM usage_reservations r LEFT JOIN description_history h ON h.id=r.id
      WHERE r.owner_id=$1 AND r.request_id=$2`, [`user:${userId}`, requestId]);
  if (!row) return null;
  if (row.status === "completed" && row.outputs && row.language) {
    const remaining = (await getUsageStatus({ userId })).remaining;
    const base = { language: row.language, remaining, replayed: true, reservationId: row.id };
    return row.outputs.task ? { ...base, text: row.outputs.detailed } : { ...base, outputs: {
      detailed: row.outputs.detailed, short: row.outputs.short, alt: row.outputs.alt, social: row.outputs.social } };
  }
  if (row.status === "reserved") {
    throw new BillingError("REQUEST_IN_PROGRESS", "The earlier request for this image is still processing. Check again shortly; a new request is not needed.", 409);
  }
  throw new BillingError("REQUEST_FAILED", "The earlier request for this image failed and its credits were returned. Retry to start a new request.", 409);
}

export function idempotencyKeyProblem(value: unknown) {
  if (typeof value !== "string") return "Send an idempotency key with every generation request.";
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(value)) return "The idempotency key is invalid.";
  return null;
}

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getBillingPool } from "../db";
import { completeUsage, getUsageStatus, refundUsage, reserveUsage } from "../usage";
import { createExtensionGrant, estimateExtension, exchangeExtensionCode, extensionIdentity, listExtensionGrants, refreshExtensionGrant, replayReservation, revokeExtensionGrant, EXTENSION_MAX_BATCH } from "../../extension/grants";

const database = process.env.TEST_DATABASE_URL;
// Two builds, two IDs: the unpacked/test package keeps the ID pinned by the manifest key, the Chrome
// Web Store build (pack --store, no key) gets its own ID from the store. The site lists both.
const PINNED_ID = "hdihappfehblojnnenpbeieniclbkjag";
const STORE_ID = "kcgocmpfphfmpagfdndaejmppalmhhig";
const OTHER = "abcdefghijklmnopabcdefghijklmnop";
process.env.CHROME_EXTENSION_IDS = `${STORE_ID},${PINNED_ID}`;
process.env.AUTH_SECRET ||= "extension-test-secret-that-is-long-enough-1234";
if (database) {
  if (!/^describe_audit(?:_\w+)?$/.test(new URL(database).pathname.slice(1))) throw new Error("Use an isolated describe_audit database for billing tests.");
  process.env.DATABASE_URL = database;
}
after(async () => { if (database) await getBillingPool().end(); });
const call = (token: string, origin = `chrome-extension://${PINNED_ID}`) => extensionIdentity(new Request("https://site.example/api/extension/session", {
  method: "POST", headers: { origin, authorization: `Bearer ${token}` } }));


test("extension grant lifecycle: exchange once, refresh with rotation, revoke everywhere", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const grant = await createExtensionGrant(userId, PINNED_ID, "Chrome extension");
  assert.match(grant.code, /^[A-Za-z0-9_-]{43}$/);
  await assert.rejects(exchangeExtensionCode(grant.code, OTHER), { code: "INVALID_CODE" });
  await assert.rejects(exchangeExtensionCode(grant.code, STORE_ID), { code: "INVALID_CODE" }, "the code belongs to the build that requested it");
  const issued = await exchangeExtensionCode(grant.code, PINNED_ID);
  assert.equal(issued.userId, userId); assert.equal(issued.grantId, grant.id); assert.equal(issued.expiresIn, 900);
  assert.equal((await call(issued.accessToken)).grantId, grant.id);
  await assert.rejects(call(issued.accessToken, `chrome-extension://${OTHER}`), { code: "EXTENSION_ORIGIN_REJECTED" });
  await assert.rejects(exchangeExtensionCode(grant.code, PINNED_ID), { code: "INVALID_CODE" }, "codes are single-use");
  // A code that was never exchanged expires and leaves the grant without a token.
  const unused = await createExtensionGrant(userId, PINNED_ID);
  await assert.rejects(call(issued.accessToken.replace(/./g, "a")), { status: 401 });
  assert.ok(unused.id);

  const refreshed = await refreshExtensionGrant(issued.refreshToken, PINNED_ID);
  assert.notEqual(refreshed.refreshToken, issued.refreshToken);
  assert.equal((await call(refreshed.accessToken)).userId, userId);
  // The replaced token stays valid for the grace window so a lost response does not sign the extension out.
  const again = await refreshExtensionGrant(issued.refreshToken, PINNED_ID);
  assert.equal((await call(again.accessToken)).userId, userId);
  await assert.rejects(refreshExtensionGrant(issued.refreshToken, PINNED_ID), { status: 401 }, "the grace window covers one retry");
  await assert.rejects(refreshExtensionGrant("short", PINNED_ID), { status: 401 });

  const listed = await listExtensionGrants(userId);
  assert.equal(listed.length, 2); assert.equal(listed[0].clientId, PINNED_ID); assert.equal(listed[0].revokedAt, null);
  await revokeExtensionGrant(grant.id, userId);
  await assert.rejects(revokeExtensionGrant(grant.id, userId), { code: "GRANT_NOT_FOUND" });
  await assert.rejects(call(refreshed.accessToken), { code: "SESSION_REVOKED" }, "revocation invalidates issued access tokens immediately");
  await assert.rejects(refreshExtensionGrant(again.refreshToken, PINNED_ID), { code: "SESSION_REVOKED" });
  await assert.rejects(refreshExtensionGrant(refreshed.refreshToken, PINNED_ID), { status: 401 }, "a token replaced through the grace path is gone");
  await assert.rejects(exchangeExtensionCode("z".repeat(43), PINNED_ID), { code: "INVALID_CODE" });
});

test("the store build is its own client: each build's grant and tokens work from its origin only", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const builds: [string, string][] = [[STORE_ID, PINNED_ID], [PINNED_ID, STORE_ID]];
  for (const [owner, other] of builds) {
    const grant = await createExtensionGrant(userId, owner, "Chrome extension");
    await assert.rejects(exchangeExtensionCode(grant.code, other), { code: "INVALID_CODE" }, "the code is redeemed by the build that requested it");
    const issued = await exchangeExtensionCode(grant.code, owner);
    assert.equal((await call(issued.accessToken, `chrome-extension://${owner}`)).grantId, grant.id);
    await assert.rejects(call(issued.accessToken, `chrome-extension://${other}`), { code: "LOGIN_REQUIRED", status: 401 }, "an access token of one build is refused by the other");
    await assert.rejects(refreshExtensionGrant(issued.refreshToken, other), { code: "LOGIN_REQUIRED", status: 401 });
    const refreshed = await refreshExtensionGrant(issued.refreshToken, owner);
    assert.equal((await call(refreshed.accessToken, `chrome-extension://${owner}`)).userId, userId);
    await assert.rejects(call(issued.accessToken, `chrome-extension://${OTHER}`), { code: "EXTENSION_ORIGIN_REJECTED", status: 403 }, "an origin that is not on the list is refused before its token is read");
  }
  const clients = (await listExtensionGrants(userId)).map(grant => grant.clientId);
  assert.deepEqual([...clients].sort(), [STORE_ID, PINNED_ID].sort(), "both builds appear in the account's sign-in list");
});

test("CHROME_EXTENSION_IDS decides which builds may call: with only the store ID listed, the pinned test origin is rejected", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const grant = await createExtensionGrant(userId, STORE_ID);
  const { accessToken } = await exchangeExtensionCode(grant.code, STORE_ID);
  const previous = process.env.CHROME_EXTENSION_IDS;
  try {
    process.env.CHROME_EXTENSION_IDS = STORE_ID;
    assert.equal((await call(accessToken, `chrome-extension://${STORE_ID}`)).grantId, grant.id);
    await assert.rejects(call(accessToken, `chrome-extension://${PINNED_ID}`), { code: "EXTENSION_ORIGIN_REJECTED", status: 403 });
    await assert.rejects(call(accessToken, `chrome-extension://${OTHER}`), { code: "EXTENSION_ORIGIN_REJECTED", status: 403 });
    process.env.CHROME_EXTENSION_IDS = "";
    await assert.rejects(call(accessToken, `chrome-extension://${STORE_ID}`), { code: "EXTENSION_NOT_CONFIGURED", status: 503 }, "an empty list fails closed");
  } finally { process.env.CHROME_EXTENSION_IDS = previous; }
  // Back on the full list, the same token is still bound to the store build.
  assert.equal((await call(accessToken, `chrome-extension://${STORE_ID}`)).grantId, grant.id);
  await assert.rejects(call(accessToken, `chrome-extension://${PINNED_ID}`), { code: "LOGIN_REQUIRED", status: 401 });
});

test("estimates apply the website price and the balance; batches are not tied to Pro (1.0.7)", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const status = await getUsageStatus({ userId });
  assert.equal(status.isPro, false); assert.equal(status.canBatch, true, "a non-Pro signed-in account may batch");
  const one = await estimateExtension(userId, 1, false);
  assert.equal(one.credits, 10); assert.equal(one.remaining, status.remaining); assert.equal(one.isPro, false); assert.equal(one.canBatch, true); assert.equal(one.sufficient, true);
  const batch = await estimateExtension(userId, 2, true);
  assert.equal(batch.credits, 20); assert.equal(batch.canBatch, true); assert.equal(batch.sufficient, true, "a non-Pro account with credits gets a sufficient batch estimate");
  const tooMany = await estimateExtension(userId, Math.ceil(status.remaining / 10) + 1, false);
  assert.equal(tooMany.sufficient, false, "sufficient depends on the balance alone");
  const tooManyBatch = await estimateExtension(userId, Math.ceil(status.remaining / 10) + 1, true);
  assert.equal(tooManyBatch.sufficient, false);
  assert.equal(EXTENSION_MAX_BATCH, 50);
  const full = await estimateExtension(userId, EXTENSION_MAX_BATCH, true);
  assert.equal(full.credits, 500, "a full batch of 50 estimates 500 credits");
  await assert.rejects(estimateExtension(userId, EXTENSION_MAX_BATCH + 1, true), { code: "INVALID_ESTIMATE", status: 400 }, "the 50-image cap");
  await assert.rejects(estimateExtension(userId, 0, true), { code: "INVALID_ESTIMATE" });
  // Pro keeps its own balance and status; the estimate does not treat it differently.
  const suffix = randomUUID().replaceAll("-", "");
  const proId = `google:${suffix}`;
  await getBillingPool().query(`INSERT INTO billing_orders(id,user_id,offer_id,product_id,environment,amount_cents,status,credit_amount,confirmed_at)
    VALUES($1,$2,'pro-month',$3,'test',990,'confirmed',4000,now())`, [randomUUID(), proId, `prod_${suffix}`]);
  const order = await getBillingPool().query("SELECT id FROM billing_orders WHERE user_id=$1", [proId]);
  await getBillingPool().query(`INSERT INTO billing_subscriptions(id,user_id,order_id,product_id,customer_id,status,paid_through)
    VALUES($1,$2,$3,$4,$5,'active',now()+interval '20 days')`, [`sub_${suffix}`, proId, order.rows[0].id, `prod_${suffix}`, `cus_${suffix}`]);
  const pro = await estimateExtension(proId, 2, true);
  assert.equal(pro.isPro, true); assert.equal(pro.canBatch, true); assert.equal(pro.sufficient, true);
});

test("idempotent replay never charges twice: completed results replay, pending and refunded requests are reported", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const before = (await getUsageStatus({ userId })).remaining;
  const key = randomUUID();
  assert.equal(await replayReservation(userId, key), null);
  const usage = await reserveUsage({ userId, requestId: key, batch: false });
  assert.equal((await getUsageStatus({ userId })).remaining, before - 10);
  await assert.rejects(replayReservation(userId, key), { code: "REQUEST_IN_PROGRESS", status: 409 });
  await assert.rejects(reserveUsage({ userId, requestId: key, batch: false }), { code: "REQUEST_ALREADY_USED" }, "a duplicate reservation is refused");
  const outputs = { detailed: "d", short: "s", alt: "a", social: "c" };
  await completeUsage(usage.reservationId, { language: "French", outputs });
  const replayed = await replayReservation(userId, key);
  assert.deepEqual(replayed, { outputs, language: "French", remaining: before - 10, replayed: true, reservationId: usage.reservationId });
  assert.equal((await getUsageStatus({ userId })).remaining, before - 10, "replay does not change the balance");
  const rows = await getBillingPool().query("SELECT count(*)::int AS n FROM usage_reservations WHERE owner_id=$1", [`user:${userId}`]);
  assert.equal(rows.rows[0].n, 1, "replay does not create a second reservation");

  const failedKey = randomUUID();
  const failed = await reserveUsage({ userId, requestId: failedKey, batch: false });
  await refundUsage(failed.reservationId);
  await assert.rejects(replayReservation(userId, failedKey), { code: "REQUEST_FAILED", status: 409 });
  assert.equal((await getUsageStatus({ userId })).remaining, before - 10);

  // The same guarantee for a batch started by a non-Pro account: a retried batch replays its stored
  // result and never reserves or charges a second time.
  const batchKey = randomUUID();
  const batchStart = (await getUsageStatus({ userId })).remaining;
  const batch = await reserveUsage({ userId, requestId: batchKey, batch: true });
  assert.equal(batch.remaining, batchStart - 10);
  assert.equal((await getUsageStatus({ userId })).canBatch, true, "the account is not Pro and still batches");
  await completeUsage(batch.reservationId, { language: "German", outputs });
  const batchReplay = await replayReservation(userId, batchKey);
  assert.deepEqual(batchReplay, { outputs, language: "German", remaining: batchStart - 10, replayed: true, reservationId: batch.reservationId });
  await assert.rejects(reserveUsage({ userId, requestId: batchKey, batch: true }), { code: "REQUEST_ALREADY_USED" });
  assert.equal((await getUsageStatus({ userId })).remaining, batchStart - 10, "the batch replay charged nothing");
  assert.equal((await getBillingPool().query("SELECT count(*)::int AS n FROM usage_reservations WHERE owner_id=$1 AND request_id=$2", [`user:${userId}`, batchKey])).rows[0].n, 1, "one reservation for the batch");
});

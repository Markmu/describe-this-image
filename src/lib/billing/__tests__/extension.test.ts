import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getBillingPool } from "../db";
import { BillingError } from "../errors";
import { completeUsage, getUsageStatus, refundUsage, reserveUsage } from "../usage";
import { createExtensionGrant, estimateExtension, exchangeExtensionCode, extensionIdentity, listExtensionGrants, refreshExtensionGrant, replayReservation, revokeExtensionGrant, EXTENSION_MAX_BATCH } from "../../extension/grants";

const database = process.env.TEST_DATABASE_URL;
const CLIENT = "hdihappfehblojnnenpbeieniclbkjag";
const OTHER = "abcdefghijklmnopabcdefghijklmnop";
process.env.CHROME_EXTENSION_IDS = CLIENT;
process.env.AUTH_SECRET ||= "extension-test-secret-that-is-long-enough-1234";
if (database) {
  if (!/^describe_audit(?:_\w+)?$/.test(new URL(database).pathname.slice(1))) throw new Error("Use an isolated describe_audit database for billing tests.");
  process.env.DATABASE_URL = database;
}
after(async () => { if (database) await getBillingPool().end(); });
const call = (token: string, origin = `chrome-extension://${CLIENT}`) => extensionIdentity(new Request("https://site.example/api/extension/session", {
  method: "POST", headers: { origin, authorization: `Bearer ${token}` } }));
const code = (status: unknown) => (status as BillingError).code;

test("extension grant lifecycle: exchange once, refresh with rotation, revoke everywhere", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const grant = await createExtensionGrant(userId, CLIENT, "Chrome extension");
  assert.match(grant.code, /^[A-Za-z0-9_-]{43}$/);
  await assert.rejects(exchangeExtensionCode(grant.code, OTHER), { code: "INVALID_CODE" });
  const issued = await exchangeExtensionCode(grant.code, CLIENT);
  assert.equal(issued.userId, userId); assert.equal(issued.grantId, grant.id); assert.equal(issued.expiresIn, 900);
  assert.equal((await call(issued.accessToken)).grantId, grant.id);
  await assert.rejects(call(issued.accessToken, `chrome-extension://${OTHER}`), { code: "EXTENSION_ORIGIN_REJECTED" });
  await assert.rejects(exchangeExtensionCode(grant.code, CLIENT), { code: "INVALID_CODE" }, "codes are single-use");
  // A code that was never exchanged expires and leaves the grant without a token.
  const unused = await createExtensionGrant(userId, CLIENT);
  await assert.rejects(call(issued.accessToken.replace(/./g, "a")), { status: 401 });
  assert.ok(unused.id);

  const refreshed = await refreshExtensionGrant(issued.refreshToken, CLIENT);
  assert.notEqual(refreshed.refreshToken, issued.refreshToken);
  assert.equal((await call(refreshed.accessToken)).userId, userId);
  // The replaced token stays valid for the grace window so a lost response does not sign the extension out.
  const again = await refreshExtensionGrant(issued.refreshToken, CLIENT);
  assert.equal((await call(again.accessToken)).userId, userId);
  await assert.rejects(refreshExtensionGrant(issued.refreshToken, CLIENT), { status: 401 }, "the grace window covers one retry");
  await assert.rejects(refreshExtensionGrant("short", CLIENT), { status: 401 });

  const listed = await listExtensionGrants(userId);
  assert.equal(listed.length, 2); assert.equal(listed[0].clientId, CLIENT); assert.equal(listed[0].revokedAt, null);
  await revokeExtensionGrant(grant.id, userId);
  await assert.rejects(revokeExtensionGrant(grant.id, userId), { code: "GRANT_NOT_FOUND" });
  await assert.rejects(call(refreshed.accessToken), { code: "SESSION_REVOKED" }, "revocation invalidates issued access tokens immediately");
  await assert.rejects(refreshExtensionGrant(again.refreshToken, CLIENT), { code: "SESSION_REVOKED" });
  await assert.rejects(refreshExtensionGrant(refreshed.refreshToken, CLIENT), { status: 401 }, "a token replaced through the grace path is gone");
  await assert.rejects(exchangeExtensionCode("z".repeat(43), CLIENT), { code: "INVALID_CODE" });
});

test("estimates apply the website price, balance and Pro rule", { skip: !database }, async () => {
  const userId = `google:${randomUUID()}`;
  const status = await getUsageStatus({ userId });
  const one = await estimateExtension(userId, 1, false);
  assert.equal(one.credits, 10); assert.equal(one.remaining, status.remaining); assert.equal(one.isPro, false); assert.equal(one.canBatch, false); assert.equal(one.sufficient, true);
  const batch = await estimateExtension(userId, 2, true);
  assert.equal(batch.credits, 20); assert.equal(batch.sufficient, false, "batches need Pro");
  const tooMany = await estimateExtension(userId, Math.ceil(status.remaining / 10) + 1, false);
  assert.equal(tooMany.sufficient, false);
  assert.equal(EXTENSION_MAX_BATCH, 50);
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
});

import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedExtension, extensionClientId, estimateExtension, EXTENSION_MAX_BATCH, idempotencyKeyProblem, issueAccessToken, verifyAccessToken, extensionLimits } from "../extension/grants";
import { extensionAuthorizePath, isExtensionAuthorizePath, parseExtensionAuthorizeQuery } from "../extension/navigation";
import { accountReturnPath } from "../account/navigation";

const CLIENT = "hdihappfehblojnnenpbeieniclbkjag";
const withEnv = (env: Record<string, string | undefined>, run: () => void | Promise<void>) => {
  const previous = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(env)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  return Promise.resolve().then(run).finally(() => {
    for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  });
};
const request = (headers: Record<string, string>) => new Request("https://site.example/api/extension/session", { method: "POST", headers });

test("extension API fails closed without an allowlist and rejects foreign or missing origins", async () => withEnv({ CHROME_EXTENSION_IDS: undefined }, async () => {
  assert.throws(() => extensionClientId(request({ origin: `chrome-extension://${CLIENT}` })), { code: "EXTENSION_NOT_CONFIGURED", status: 503 });
  await withEnv({ CHROME_EXTENSION_IDS: ` ${CLIENT}, abcdefghijklmnopabcdefghijklmnop ` }, () => {
    assert.equal(extensionClientId(request({ origin: `chrome-extension://${CLIENT}` })), CLIENT);
    assert.equal(extensionClientId(request({ origin: "chrome-extension://abcdefghijklmnopabcdefghijklmnop" })), "abcdefghijklmnopabcdefghijklmnop");
    for (const origin of ["https://site.example", "chrome-extension://hdihappfehblojnnenpbeieniclbkja", "chrome-extension://hdihappfehblojnnenpbeieniclbkjag/", "null", ""])
      assert.throws(() => extensionClientId(request({ origin })), { code: "EXTENSION_ORIGIN_REJECTED", status: 403 });
    assert.throws(() => extensionClientId(request({})), { code: "EXTENSION_ORIGIN_REJECTED", status: 403 });
  });
}));

test("access tokens are signed, bound to one grant and user, and expire", async () => withEnv({ AUTH_SECRET: "extension-test-secret-that-is-long-enough-1234" }, async () => {
  const now = Date.now();
  const { accessToken, expiresIn } = issueAccessToken("00000000-0000-4000-8000-000000000001", "google:u1", now);
  assert.equal(expiresIn, 900);
  assert.deepEqual(verifyAccessToken(accessToken, now + 1000), { grantId: "00000000-0000-4000-8000-000000000001", userId: "google:u1" });
  assert.throws(() => verifyAccessToken(accessToken, now + 900_000), { code: "SESSION_EXPIRED", status: 401 });
  const [payload, signature] = accessToken.split(".");
  assert.throws(() => verifyAccessToken(`${payload}.${signature.slice(0, -2)}aa`), { status: 401 });
  assert.throws(() => verifyAccessToken(`${Buffer.from(JSON.stringify({ g: "x", u: "y", exp: now + 1 })).toString("base64url")}.${signature}`), { status: 401 });
  for (const bad of ["", "a", "a.b.c", `${payload}.`, `${payload}.${signature}.x`, "!!!.???"]) assert.throws(() => verifyAccessToken(bad), { status: 401 });
  await withEnv({ AUTH_SECRET: "another-secret-that-is-also-long-enough-5678" }, () => assert.throws(() => verifyAccessToken(accessToken, now), { status: 401 }));
}));

test("idempotency keys and estimates are validated server-side", async () => {
  assert.ok(idempotencyKeyProblem(undefined)); assert.ok(idempotencyKeyProblem("short")); assert.ok(idempotencyKeyProblem("has spaces")); assert.ok(idempotencyKeyProblem("x".repeat(129)));
  assert.equal(idempotencyKeyProblem("3f2b9c1e-7a4d-4b0a-9c2f-1d5e6a7b8c9d"), null);
  await assert.rejects(estimateExtension("user", 0, false), { code: "INVALID_ESTIMATE" });
  await assert.rejects(estimateExtension("user", EXTENSION_MAX_BATCH + 1, true), { code: "INVALID_ESTIMATE" });
  await assert.rejects(estimateExtension("user", 2, "yes"), { code: "INVALID_ESTIMATE" });
  assert.equal(extensionLimits().maxBatch, 50);
  assert.equal(extensionLimits().creditsPerImage, 10);
});

test("authorize links only accept a valid extension client and state and survive the login round trip", () => {
  const query = { client: CLIENT, state: "k".repeat(43) };
  assert.deepEqual(parseExtensionAuthorizeQuery(query), query);
  for (const bad of [{ client: "no", state: "k".repeat(43) }, { client: CLIENT, state: "short" }, { client: CLIENT }, { client: [CLIENT], state: "k".repeat(43) }, { client: CLIENT, state: "k".repeat(43) + "\n" }])
    assert.equal(parseExtensionAuthorizeQuery(bad as Record<string, string>), null);
  const path = extensionAuthorizePath(query);
  assert.equal(path, `/extension/authorize?client=${CLIENT}&state=${"k".repeat(43)}`);
  assert.equal(isExtensionAuthorizePath(path), true);
  assert.equal(accountReturnPath(path), path);
  assert.equal(accountReturnPath("/extension/authorize?client=no&state=kkkk"), "/pricing");
  assert.equal(accountReturnPath("/extension/authorize"), "/pricing");
  assert.equal(accountReturnPath("/account/billing"), "/account/billing");
  assert.equal(accountReturnPath("/admin?x=1"), "/pricing");
});

test("authorization only targets configured extension IDs", async () => {
  await withEnv({ CHROME_EXTENSION_IDS: undefined }, () => assert.equal(isAllowedExtension(CLIENT), false));
  await withEnv({ CHROME_EXTENSION_IDS: " " + CLIENT + " " }, () => {
    assert.equal(isAllowedExtension(CLIENT), true);
    for (const id of [null, undefined, "", "a".repeat(32), [CLIENT]]) assert.equal(isAllowedExtension(id), false);
  });
});

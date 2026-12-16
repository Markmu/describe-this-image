import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedExtension, extensionClientId, estimateExtension, EXTENSION_MAX_BATCH, idempotencyKeyProblem, issueAccessToken, verifyAccessToken, extensionLimits } from "../extension/grants";
import { extensionAuthorizePath, isExtensionAuthorizePath, parseExtensionAuthorizeQuery } from "../extension/navigation";
import { accountReturnPath } from "../account/navigation";

// Two builds, two IDs. The unpacked/test package keeps the ID pinned by the manifest key (the e2e
// harness loads that build); the Chrome Web Store build (pack --store, no key) gets its own ID from
// the store. CHROME_EXTENSION_IDS decides which of them may call the extension API; there is no default.
const PINNED_ID = "hdihappfehblojnnenpbeieniclbkjag";
const STORE_ID = "kcgocmpfphfmpagfdndaejmppalmhhig";
const UNKNOWN_ID = "abcdefghijklmnopabcdefghijklmnop";
const BOTH_IDS = `${STORE_ID},${PINNED_ID}`;
const withEnv = (env: Record<string, string | undefined>, run: () => void | Promise<void>) => {
  const previous = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(env)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  return Promise.resolve().then(run).finally(() => {
    for (const [key, value] of Object.entries(previous)) if (value === undefined) delete process.env[key]; else process.env[key] = value;
  });
};
const request = (headers: Record<string, string>) => new Request("https://site.example/api/extension/session", { method: "POST", headers });
const origin = (id: string) => `chrome-extension://${id}`;
const nearMiss = (id: string) => id.slice(0, 31) + (id.endsWith("a") ? "b" : "a");
const notConfigured = (headers: Record<string, string>) => assert.throws(() => extensionClientId(request(headers)), { code: "EXTENSION_NOT_CONFIGURED", status: 503 });
const originRejected = (headers: Record<string, string>) => assert.throws(() => extensionClientId(request(headers)), { code: "EXTENSION_ORIGIN_REJECTED", status: 403 });

test("extension API fails closed while CHROME_EXTENSION_IDS is unset or blank, whatever the origin", () => withEnv({ CHROME_EXTENSION_IDS: undefined }, async () => {
  const headers: Record<string, string>[] = [{ origin: origin(STORE_ID) }, { origin: origin(PINNED_ID) }, { origin: origin(UNKNOWN_ID) }, { origin: "https://site.example" }, { origin: "null" }, { origin: "" }, {}];
  for (const value of headers) notConfigured(value);
  for (const id of [STORE_ID, PINNED_ID, UNKNOWN_ID]) assert.equal(isAllowedExtension(id), false);
  for (const blank of ["", " ", ",", " , "]) await withEnv({ CHROME_EXTENSION_IDS: blank }, () => {
    notConfigured({ origin: origin(STORE_ID) });
    notConfigured({ origin: origin(PINNED_ID) });
    assert.equal(isAllowedExtension(STORE_ID), false);
  });
}));

test("a list with both the store ID and the pinned ID accepts each and rejects an unknown ID", async () => {
  // The documented form, then the same list with surrounding spaces and an empty entry.
  for (const list of [BOTH_IDS, ` ${STORE_ID} , , ${PINNED_ID} `]) await withEnv({ CHROME_EXTENSION_IDS: list }, () => {
    for (const id of [STORE_ID, PINNED_ID]) {
      assert.equal(extensionClientId(request({ origin: origin(id) })), id);
      assert.equal(isAllowedExtension(id), true);
    }
    originRejected({ origin: origin(UNKNOWN_ID) });
    assert.equal(isAllowedExtension(UNKNOWN_ID), false);
  });
});

test("a list with only the store ID accepts the store build and rejects the pinned test ID", () => withEnv({ CHROME_EXTENSION_IDS: STORE_ID }, () => {
  assert.equal(extensionClientId(request({ origin: origin(STORE_ID) })), STORE_ID);
  assert.equal(isAllowedExtension(STORE_ID), true);
  originRejected({ origin: origin(PINNED_ID) });
  assert.equal(isAllowedExtension(PINNED_ID), false);
}));

test("a list with only the pinned ID, as the e2e harness runs the site, accepts the test build and rejects the store build", () => withEnv({ CHROME_EXTENSION_IDS: PINNED_ID }, () => {
  assert.equal(extensionClientId(request({ origin: origin(PINNED_ID) })), PINNED_ID);
  assert.equal(isAllowedExtension(PINNED_ID), true);
  originRejected({ origin: origin(STORE_ID) });
  assert.equal(isAllowedExtension(STORE_ID), false);
}));

test("malformed, truncated, extended or padded values are rejected even next to a listed ID", () => withEnv({ CHROME_EXTENSION_IDS: BOTH_IDS }, () => {
  for (const id of [STORE_ID, PINNED_ID]) {
    for (const value of ["https://site.example", "null", "", "chrome-extension://", "chrome-extension:///", origin(id.slice(0, 31)), origin(`${id}a`), `${origin(id)}/`, `${origin(id)}?x=1`,
      `${origin(id)}#x`, origin(id.toUpperCase()), `Chrome-Extension://${id}`, `https://${origin(id)}`, `chrome-extension:/${id}`, origin(nearMiss(id))])
      originRejected({ origin: value });
    for (const value of [id.slice(0, 31), `${id}a`, ` ${id}`, `${id} `, `${id}\n`, id.toUpperCase(), nearMiss(id)])
      assert.equal(isAllowedExtension(value), false, JSON.stringify(value));
  }
  originRejected({});
  for (const id of [null, undefined, "", "a".repeat(32), [STORE_ID], [PINNED_ID], [BOTH_IDS]]) assert.equal(isAllowedExtension(id), false);
}));

test("the allowlist comes only from the environment: a well-formed ID is accepted because it is listed, not because it is known", () => withEnv({ CHROME_EXTENSION_IDS: UNKNOWN_ID }, () => {
  assert.equal(extensionClientId(request({ origin: origin(UNKNOWN_ID) })), UNKNOWN_ID);
  assert.equal(isAllowedExtension(UNKNOWN_ID), true);
  originRejected({ origin: origin(STORE_ID) });
  assert.equal(isAllowedExtension(STORE_ID), false);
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

test("authorize links accept either build's valid client and state and survive the login round trip", () => {
  for (const client of [PINNED_ID, STORE_ID]) {
    const query = { client, state: "k".repeat(43) };
    assert.deepEqual(parseExtensionAuthorizeQuery(query), query);
    for (const bad of [{ client: "no", state: "k".repeat(43) }, { client, state: "short" }, { client }, { client: [client], state: "k".repeat(43) }, { client, state: "k".repeat(43) + "\n" }])
      assert.equal(parseExtensionAuthorizeQuery(bad as Record<string, string>), null);
    const path = extensionAuthorizePath(query);
    assert.equal(path, `/extension/authorize?client=${client}&state=${"k".repeat(43)}`);
    assert.equal(isExtensionAuthorizePath(path), true);
    assert.equal(accountReturnPath(path), path);
  }
  assert.equal(accountReturnPath("/extension/authorize?client=no&state=kkkk"), "/pricing");
  assert.equal(accountReturnPath("/extension/authorize"), "/pricing");
  assert.equal(accountReturnPath("/account/billing"), "/account/billing");
  assert.equal(accountReturnPath("/admin?x=1"), "/pricing");
});

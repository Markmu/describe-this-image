import test from "node:test";
import assert from "node:assert/strict";
import { createImageUpload, readUploadedImage, verifyImageUpload } from "../image-upload";
import { MAX_IMAGE_BYTES } from "../image-input";

Object.assign(process.env, {
  R2_ACCOUNT_ID: "a".repeat(32), R2_BUCKET_NAME: "upload-test", R2_ACCESS_KEY_ID: "fixture", R2_SECRET_ACCESS_KEY: "fixture",
  AUTH_SECRET: "a-private-fixture-key-for-upload-tickets",
});

test("R2 PUT signature binds object, size, type and create-only headers", async t => {
  const owner = "guest:fixture";
  const ticket = await createImageUpload(owner, "image/jpeg", MAX_IMAGE_BYTES, false);
  const url = new URL(ticket.url);
  const upload = verifyImageUpload(ticket.uploadToken, owner, false);
  assert.equal(url.origin, `https://${"a".repeat(32)}.r2.cloudflarestorage.com`);
  assert.equal(url.pathname, `/upload-test/image-uploads/${upload.id}`);
  assert.equal(url.searchParams.get("X-Amz-Expires"), "120");
  assert.equal(url.searchParams.get("X-Amz-SignedHeaders"), "content-length;content-type;host;if-none-match");
  assert.deepEqual(ticket.headers, { "Content-Type": "image/jpeg", "If-None-Match": "*" });
  assert.equal(upload.size, MAX_IMAGE_BYTES);
  assert.throws(() => verifyImageUpload(ticket.uploadToken, "guest:someone-else", false), { status: 403 });
  assert.throws(() => verifyImageUpload(ticket.uploadToken, owner, true), { status: 403 });
  assert.throws(() => verifyImageUpload(ticket.uploadToken.replace("image/jpeg", "image/png"), owner, false), { status: 403 });
  await assert.rejects(createImageUpload(owner, "image/jpeg", MAX_IMAGE_BYTES + 1, false), { status: 413 });
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 301_000);
  assert.throws(() => verifyImageUpload(ticket.uploadToken, owner, false), { status: 410 });
});

test("R2 reads reject missing objects and enforce the signed byte count during streaming", async t => {
  const ticket = await createImageUpload("user:fixture", "image/png", 4, true);
  const upload = verifyImageUpload(ticket.uploadToken, "user:fixture", true);
  const options = { headers: { "Content-Type": "image/png", "Content-Length": "4" } };
  const responses = [
    new Response(Uint8Array.of(1, 2, 3, 4), options),
    new Response(Uint8Array.of(1, 2, 3, 4, 5), options),
    new Response(Uint8Array.of(1, 2, 3), options),
    new Response(Uint8Array.of(1, 2, 3, 4), { headers: { ...options.headers, "Content-Type": "image/jpeg" } }),
    new Response(null, { status: 404 }),
  ];
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    assert.equal(new URL(request.url).pathname, `/upload-test/image-uploads/${upload.id}`);
    assert.equal(request.method, "GET");
    assert.match(request.headers.get("authorization") ?? "", /^AWS4-HMAC-SHA256 /);
    const response = responses.shift();
    assert.ok(response);
    return response;
  });
  const signal = new AbortController().signal;
  assert.deepEqual(await readUploadedImage(upload, signal), Buffer.from([1, 2, 3, 4]));
  for (const status of [400, 400, 400, 410]) {
    await assert.rejects(readUploadedImage(upload, signal), { status });
  }
});

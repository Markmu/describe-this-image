import test from "node:test";
import assert from "node:assert/strict";
import { generateDescription, ImageRequestError } from "../image-client";
import { MAX_IMAGE_BYTES } from "../image-input";

for (const batch of [false, true]) {
  test(`client uploads binary to storage and preserves the safety rejection (batch=${batch})`, async t => {
    const file = new File([new Uint8Array(MAX_IMAGE_BYTES)], "large.png", { type: "image/png" });
    const url = "https://bucket.r2.example/image-uploads/object";
    const headers = { "Content-Type": file.type, "If-None-Match": "*" };
    const calls: string[] = [];
    t.mock.method(globalThis, "fetch", async (path: string, init: RequestInit) => {
      calls.push(path);
      assert.ok(init.signal instanceof AbortSignal);
      if (path === "/api/describe/upload") {
        assert.deepEqual(JSON.parse(String(init.body)), { type: file.type, size: file.size, batch });
        return Response.json({ url, headers, uploadToken: "fixture-ticket" });
      }
      if (path === url) {
        assert.equal(init.method, "PUT");
        assert.equal(init.body, file);
        assert.deepEqual(init.headers, headers);
        assert.equal(init.credentials, "omit");
        return new Response(null, { status: 200 });
      }
      assert.deepEqual(JSON.parse(String(init.body)), { uploadToken: "fixture-ticket", language: "English", batch });
      return Response.json({ error: "Choose another image.", code: "CONTENT_BLOCKED" }, { status: 422 });
    });
    await assert.rejects(generateDescription(file, "English", batch), (error: unknown) => {
      assert.ok(error instanceof ImageRequestError);
      assert.equal(error.code, "CONTENT_BLOCKED");
      assert.equal(error.message, "Choose another image.");
      return true;
    });
    assert.deepEqual(calls, ["/api/describe/upload", url, "/api/describe"]);
  });
}

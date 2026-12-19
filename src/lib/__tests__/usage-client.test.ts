import assert from "node:assert/strict";
import test from "node:test";
import { canGenerate, readUsage } from "../usage-client";
import { generationFailure, ImageRequestError } from "../image-client";

test("usage failures never imply that generation is offline", async (t) => {
  const signal = new AbortController().signal;
  const offline = { generationAvailable: false, remaining: 30, canBatch: false };
  const request = t.mock.method(globalThis, "fetch", async () => Response.json(offline, { status: 503 }));
  assert.equal(await readUsage(signal), null);
  request.mock.mockImplementation(async () => Response.json({ generationAvailable: false }));
  assert.equal(await readUsage(signal), null);
  request.mock.mockImplementation(async () => {
    throw new Error("Disconnected");
  });
  assert.equal(await readUsage(signal), null);
  request.mock.mockImplementation(async () => Response.json(offline));
  assert.deepEqual(await readUsage(signal), offline);
});

test("generation needs a verified balance, available service and batch eligibility", () => {
  const guest = { generationAvailable: true, remaining: 10, canBatch: false };
  assert.equal(canGenerate(null), false);
  assert.equal(canGenerate({ ...guest, generationAvailable: false }), false);
  assert.equal(canGenerate({ ...guest, remaining: 0 }), false);
  assert.equal(canGenerate(guest), true);
  assert.equal(canGenerate(guest, true), false);
  assert.equal(canGenerate({ ...guest, canBatch: true }, true), true);
});

test("safety and generation errors have distinct messages and preserve request references", () => {
  const message = (code: string) =>
    generationFailure(new ImageRequestError("error", code, "ref123"), (key) => key);
  assert.match(message("MODERATION_UNAVAILABLE")!, /safety checks.*ref123/);
  assert.match(message("GENERATION_UNAVAILABLE")!, /generation.*ref123/);
  assert.equal(message("CONTENT_BLOCKED"), undefined);
});

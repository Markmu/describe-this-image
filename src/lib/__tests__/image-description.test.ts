import test from "node:test";
import assert from "node:assert/strict";
import { generateImageDescription, generationReady } from "../image-description";
import { HttpError } from "../http";
import { BillingError } from "../billing/errors";
import { describeImage } from "../vision";
import { OUTPUT_MODES, taskProblem, validCharacterLimit } from "../image-input";

const input = { userId: "fixture-user", requestId: "fixture-request", batch: false, image: { mimeType: "image/png", data: "private-image" }, language: "French" };
const outputs = { detailed: "scene", short: "caption", alt: "alt", social: "social" };
const reservationId = "00000000-0000-4000-8000-000000000001";

test("reject invalid task combinations", () => {
  assert.ok(taskProblem("ocr", undefined, true));
  assert.ok(taskProblem("prompt", "extra", false));
  assert.ok(taskProblem("unknown", undefined, false));
  assert.equal(taskProblem("qa", "Which building? 🏢", false), null);
});

test("single results pass moderation and settle as compatible history, incomplete results refund", async t => {
  const previous = { key: process.env.VISION_API_KEY, model: process.env.VISION_MODEL };
  t.after(() => {
    if (previous.key === undefined) delete process.env.VISION_API_KEY;
    else process.env.VISION_API_KEY = previous.key;
    if (previous.model === undefined) delete process.env.VISION_MODEL;
    else process.env.VISION_MODEL = previous.model;
  });
  process.env.VISION_API_KEY = "fixture";
  process.env.VISION_MODEL = "fixture";
  for (const task of ["prompt", "ocr", "qa"] as const) {
    const question = task === "qa" ? "Which color?" : undefined;
    const options = { task, question };
    const language = task === "ocr" ? "Original" : "French";
    const text = task === "ocr" ? "  A  B\n  1  2\n" : "Bleu";
    let responseText = text;
    const { calls, dependencies } = harness({
      describeImage: (image, lang, _, received) => describeImage(image, lang, async (_url, init) => {
        calls.push("model");
        const body = JSON.parse(String(init?.body));
        assert.deepEqual(body.generationConfig.responseSchema.required, ["text"]);
        assert.equal(body.contents[0].parts[1].text.includes("French"), task !== "ocr");
        if (question) {
          assert.ok(body.contents[0].parts[1].text.includes(question));
          assert.ok(!JSON.stringify(body.systemInstruction).includes(question));
        }
        const parts = [{ thought: true, text: "private" }, { text: JSON.stringify({ text: responseText }) }];
        return Response.json({ candidates: [{ finishReason: "STOP", content: { parts } }] });
      }, received),
      completeUsage: async (id, saved) => {
        calls.push("complete");
        assert.equal(id, reservationId);
        assert.equal(saved?.language, language);
        assert.equal(saved?.outputs.task, task);
        assert.equal(saved?.outputs.detailed, text);
        if (question) assert.equal(saved?.outputs.short, question);
        for (const key of OUTPUT_MODES) assert.equal(typeof saved?.outputs[key], "string");
      },
    });
    assert.deepEqual(await generateImageDescription({ ...input, options }, dependencies), { text, language, remaining: 10 });
    assert.deepEqual(calls, ["reserve", "moderate", "model", "complete"]);
    calls.length = 0;
    responseText = "";
    await assert.rejects(generateImageDescription({ ...input, options }, dependencies), { status: task === "ocr" ? 422 : 502 });
    assert.deepEqual(calls, ["reserve", "moderate", "model", "refund"]);
  }
});
type Services = NonNullable<Parameters<typeof generateImageDescription>[1]>;

function harness(overrides: Partial<Services> = {}) {
  const calls: string[] = [];
  const dependencies: Services = {
    reserveUsage: async identity => {
      calls.push("reserve");
      assert.equal(identity.requestId, input.requestId);
      assert.equal("image" in identity, false);
      return { reservationId, remaining: 10 };
    },
    assertImageAllowed: async (image, requestId) => {
      calls.push("moderate");
      assert.deepEqual(image, input.image);
      assert.equal(requestId, reservationId);
    },
    describeImage: async (image, language) => {
      calls.push("describe");
      assert.deepEqual(image, input.image);
      assert.equal(language, "French");
      return outputs;
    },
    completeUsage: async (id, description) => {
      calls.push("complete"); assert.equal(id, reservationId);
      assert.deepEqual(description, { language: "French", outputs });
      assert.equal("image" in description!, false);
    },
    refundUsage: async id => { calls.push("refund"); assert.equal(id, reservationId); },
    ...overrides,
  };
  return { calls, dependencies };
}

test("guest, signed-in and batch requests reserve credits before moderation and charge after description", async () => {
  for (const identity of [{ userId: "fixture-user", batch: false }, { userId: undefined, guestId: "fixture-guest", guestSource: "a".repeat(64), batch: false }, { userId: "fixture-user", batch: true }]) {
    const { calls, dependencies } = harness();
    const result = await generateImageDescription({ ...input, ...identity }, dependencies);
    assert.deepEqual(result, { outputs, language: "French", remaining: 10 });
    assert.deepEqual(calls, ["reserve", "moderate", "describe", "complete"]);
  }
});

test("the generation service carries the server guest source into the quota boundary", async () => {
  const guestSource = "b".repeat(64);
  const { dependencies } = harness({ reserveUsage: async identity => {
    assert.equal(identity.guestSource, guestSource);
    assert.equal(identity.guestId, "fixture-guest");
    return { reservationId, remaining: 0 };
  } });
  await generateImageDescription({ ...input, userId: undefined, guestId: "fixture-guest", guestSource }, dependencies);
});

test("blocked, unavailable and timed-out moderation refunds credits and never calls Gemini", async () => {
  for (const error of [new HttpError(422, "blocked", "CONTENT_BLOCKED"), new HttpError(503, "unavailable", "MODERATION_UNAVAILABLE"), new DOMException("deadline", "TimeoutError")]) {
    const { calls, dependencies } = harness({ assertImageAllowed: async () => { calls.push("moderate"); throw error; } });
    await assert.rejects(generateImageDescription(input, dependencies), error);
    assert.deepEqual(calls, ["reserve", "moderate", "refund"]);
  }
});

test("insufficient credits prevent paid safety requests and model calls", async () => {
  const error = new BillingError("QUOTA_EXCEEDED", "insufficient", 429);
  const { calls, dependencies } = harness({ reserveUsage: async () => { calls.push("reserve"); throw error; } });
  await assert.rejects(generateImageDescription(input, dependencies), error);
  assert.deepEqual(calls, ["reserve"]);
});

test("description or settlement failures refund the reservation", async () => {
  const error = new HttpError(502, "description failed");
  for (const stage of ["describeImage", "completeUsage"] as const) {
    const { calls, dependencies } = harness({ [stage]: async () => { calls.push("failure"); throw error; } });
    await assert.rejects(generateImageDescription(input, dependencies), error);
    assert.equal(calls.at(-1), "refund");
    assert.equal(calls.filter(call => call === "refund").length, 1);
  }
});

test("refund failures retain the original content rejection and log only the reservation ID", async t => {
  const error = new HttpError(422, "blocked", "CONTENT_BLOCKED");
  const log = t.mock.method(console, "error", () => {});
  const { dependencies } = harness({
    assertImageAllowed: async () => { throw error; },
    refundUsage: async () => { throw new Error("database failure"); },
  });
  await assert.rejects(generateImageDescription(input, dependencies), error);
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [["USAGE_REFUND_PENDING", reservationId]]);
});

test("request cancellation signal reaches moderation", async () => {
  const controller = new AbortController();
  const { dependencies } = harness({ assertImageAllowed: async (_image, _id, options) => { assert.equal(options?.signal, controller.signal); } });
  await generateImageDescription({ ...input, signal: controller.signal }, dependencies);
});

test("availability requires Gemini, SeeAPI and R2 configuration", () => {
  const keys = ["VISION_API_KEY", "VISION_MODEL", "SEEAPI_API_KEY", "SEEAPI_NSFW_THRESHOLD", "R2_ACCOUNT_ID", "R2_BUCKET_NAME", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    process.env.VISION_API_KEY = "fixture";
    process.env.VISION_MODEL = "test-model";
    process.env.SEEAPI_API_KEY = "fixture";
    process.env.R2_ACCOUNT_ID = "a".repeat(32);
    process.env.R2_BUCKET_NAME = "upload-test";
    process.env.R2_ACCESS_KEY_ID = "fixture";
    process.env.R2_SECRET_ACCESS_KEY = "fixture";
    delete process.env.SEEAPI_NSFW_THRESHOLD;
    assert.equal(generationReady(), true);
    delete process.env.R2_SECRET_ACCESS_KEY;
    assert.equal(generationReady(), false);
    process.env.R2_SECRET_ACCESS_KEY = "fixture";
    delete process.env.SEEAPI_API_KEY;
    assert.equal(generationReady(), false);
    process.env.SEEAPI_API_KEY = "fixture";
    delete process.env.VISION_API_KEY;
    assert.equal(generationReady(), false);
    process.env.VISION_API_KEY = "fixture";
    process.env.SEEAPI_NSFW_THRESHOLD = "NaN";
    assert.equal(generationReady(), false);
  } finally {
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
  }
});

test("character caps accept positive integers within the service limit", () => {
  for (const value of [0, -1, 1.5, "10", null, NaN, 12001]) assert.equal(validCharacterLimit(value), false);
  for (const value of [1, 12000]) assert.equal(validCharacterLimit(value), true);
});

test("description limits apply per format before history and preserve grapheme clusters", async t => {
  for (const key of ["VISION_API_KEY", "VISION_MODEL"]) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
    process.env[key] = "fixture";
  }
  const full = { detailed: "你好世界", short: "e\u0301té", alt: "👩‍💻🌈!", social: "Hi" };
  for (const maxCharacters of [undefined, 2]) {
    const expected = maxCharacters ? { detailed: "你好", short: "e\u0301t", alt: "👩‍💻🌈", social: "Hi" } : full;
    const { dependencies } = harness({
      describeImage: (image, language, _, options, signal, limit) =>
        describeImage(image, language, async (_, init) => {
          const request = JSON.parse(String(init?.body)).contents[0].parts[1].text;
          assert.equal(request.includes("2 characters"), maxCharacters === 2);
          return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(full) }] } }] });
        }, options, signal, limit),
      completeUsage: async (_, saved) => { assert.deepEqual(saved?.outputs, expected); },
    });
    const result = await generateImageDescription({ ...input, maxCharacters, batch: !!maxCharacters }, dependencies);
    assert.deepEqual(result.outputs, expected);
  }
});

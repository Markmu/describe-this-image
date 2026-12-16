import test from "node:test";
import assert from "node:assert/strict";
import { runQueue } from "../lib/queue.js";
import { classifyFailure } from "../lib/api.js";
import { LANGUAGES, ORDINARY_TYPES, SINGLE_TYPES, batchType, extensionForType, isSupportedType } from "../lib/languages.js";

const err = kind => Object.assign(new Error(kind), { kind });

test("stop cancels queued items while the in-flight request finishes and is kept", async () => {
  const items = ["a", "b", "c", "d"].map(key => ({ key }));
  const updates = [];
  let stopped = false;
  const summary = await runQueue({
    items,
    isStopped: () => stopped,
    onUpdate: (item, update) => updates.push([item.key, update.status]),
    process: async item => { if (item.key === "b") { stopped = true; return { ok: item.key }; } return { ok: item.key }; },
  });
  assert.deepEqual(updates, [["a", "running"], ["a", "done"], ["b", "running"], ["b", "done"], ["c", "cancelled"], ["d", "cancelled"]]);
  assert.deepEqual(summary, { done: 2, failed: 0, blocked: 0, cancelled: 2 });
});

test("rows fail individually with their reason, blocked rows are marked, and nothing retries by itself", async () => {
  const items = ["a", "b", "c"].map(key => ({ key }));
  let calls = 0;
  const rows = {};
  const summary = await runQueue({ items, onUpdate: (item, update) => { rows[item.key] = update; }, process: async item => { calls++; if (item.key === "a") throw err("ambiguous"); if (item.key === "b") throw err("blocked"); return { text: "ok" }; } });
  assert.equal(calls, 3);
  assert.equal(rows.a.status, "failed");
  assert.equal(rows.a.error.kind, "ambiguous");
  assert.equal(rows.b.status, "blocked");
  assert.equal(rows.c.status, "done");
  assert.deepEqual(summary, { done: 1, failed: 1, blocked: 1, cancelled: 0 });
  assert.equal("retry" in rows.a, false);
});

test("a session, balance or permission failure halts the queue; the rest is cancelled, never restarted", async () => {
  for (const kind of ["auth", "balance", "permission"]) {
    const rows = {};
    const summary = await runQueue({ items: ["a", "b", "c"].map(key => ({ key })), onUpdate: (item, update) => { rows[item.key] = update; }, process: async item => { if (item.key === "a") throw err(kind); return {}; } });
    assert.equal(rows.a.status, "failed");
    assert.equal(rows.b.status, "cancelled");
    assert.equal(rows.c.status, "cancelled");
    assert.equal(summary.cancelled, 2, kind);
  }
});

test("failures are classified for the UI and the retry policy", () => {
  assert.equal(classifyFailure({ status: 401 }), "auth");
  assert.equal(classifyFailure({ status: 403, code: "EXTENSION_ORIGIN_REJECTED" }), "permission");
  assert.equal(classifyFailure({ status: 403, code: "PRO_REQUIRED" }), "failed", "1.0.7: no Pro kind; only an older server would send this code");
  assert.equal(classifyFailure({ status: 429, code: "QUOTA_EXCEEDED" }), "balance");
  assert.equal(classifyFailure({ status: 422, code: "CONTENT_BLOCKED" }), "blocked");
  assert.equal(classifyFailure({ status: 409, code: "REQUEST_IN_PROGRESS" }), "in-progress");
  assert.equal(classifyFailure({ status: 409, code: "REQUEST_FAILED" }), "failed");
  assert.equal(classifyFailure({ status: 0 }), "ambiguous", "no response");
  assert.equal(classifyFailure({ status: 502 }), "failed", "the server refunds before answering 5xx");
  assert.equal(classifyFailure({ status: 400 }), "failed");
  assert.equal(classifyFailure({ status: 429, code: "RATE_LIMITED" }), "rate");
});

test("languages and types match the website contract (UI strings: i18n.test.js)", () => {
  assert.equal(LANGUAGES.length, 11);
  assert.deepEqual(LANGUAGES.slice(0, 3).map(l => l.output), ["English", "Chinese", "Traditional Chinese"]);
  assert.deepEqual(SINGLE_TYPES, ["alt", "short", "detailed", "social", "prompt", "ocr", "qa"]);
  assert.equal(ORDINARY_TYPES.length, 4);
  assert.equal(extensionForType("image/gif"), "gif");
  assert.equal(isSupportedType("image/svg+xml"), false);
  assert.equal(isSupportedType("image/webp"), true);
  // 1.0.6 regression: a task remembered from single-image mode must not be sent as a batch task (a Q&A batch
  // request without a question was refused with 400 by the website).
  for (const type of ORDINARY_TYPES) assert.equal(batchType(type), type, type);
  for (const type of ["qa", "prompt", "ocr", undefined, null, ""]) assert.equal(batchType(type), "alt", String(type));
});

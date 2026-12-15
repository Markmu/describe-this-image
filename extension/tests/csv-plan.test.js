import test from "node:test";
import assert from "node:assert/strict";
import { buildCsv, csvCell, CSV_HEADER } from "../lib/csv.js";
import { plan, resultKey, nextIdempotencyKey, contentKeyOf } from "../lib/plan.js";
import { taskKey } from "../lib/languages.js";

const outputs = n => ({ alt: `alt ${n}`, short: `short ${n}`, detailed: `detailed ${n}`, social: `social ${n}` });

test("CSV neutralizes spreadsheet formulas and keeps quotes, newlines and non-ASCII text", () => {
  for (const value of ["=1+2", "+cmd", "-cmd", "@SUM(A1)", " \t=1", "\tdata", "\r\n=1", "-"]) assert.ok(csvCell(value).startsWith('"\''), value);
  assert.equal(csvCell("plain"), '"plain"');
  assert.equal(csvCell('say "hi"\nnext'), '"say ""hi""\nnext"');
  assert.equal(csvCell(null), '""');
  const csv = buildCsv([{ fileName: "landscape.jpg", originalAlt: null, language: "English", outputs: { ...outputs(1), alt: "=HYPERLINK(\"x\")" } },
    { fileName: "portrait.jpg", originalAlt: "", language: "简体中文", outputs: outputs(2) }]);
  assert.ok(csv.startsWith("\uFEFF"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], CSV_HEADER.map(csvCell).join(","));
  assert.ok(lines[1].includes('"[missing]"'), "missing attribute is distinguished from empty alt");
  assert.ok(lines[1].includes('"\'=HYPERLINK(""x"")"'), "formula prefix inside quotes is escaped");
  assert.ok(lines[2].includes('"简体中文"'));
  assert.ok(lines[2].includes('""'), "empty alt stays empty");
});

test("batch plan reuses a single-image result from the same tab: 2 selected, 1 to generate → 10 credits", () => {
  const groups = [{ key: "https://g/landscape.jpg" }, { key: "https://g/portrait.jpg" }];
  const selected = new Set(groups.map(g => g.key));
  const results = { [resultKey("https://g/landscape.jpg", "English", "alt")]: { kind: "outputs" } };
  const reused = plan({ items: groups, selected, results, type: "alt", language: "English" });
  assert.deepEqual(reused.reuse.map(g => g.key), ["https://g/landscape.jpg"]);
  assert.deepEqual(reused.need.map(g => g.key), ["https://g/portrait.jpg"]);
  assert.equal(reused.credits, 10);
  const fresh = plan({ items: groups, selected, results: {}, type: "alt", language: "English" });
  assert.equal(fresh.credits, 20, "a fresh session estimates 20 credits for two images");
  assert.equal(fresh.allReused, false);
  // Reuse is bound to language, task and question, and to the image content.
  assert.equal(plan({ items: groups.slice(0, 1), selected: new Set([groups[0].key]), results, type: "short", language: "English" }).allReused, true, "ordinary types share one result");
  assert.equal(plan({ items: groups.slice(0, 1), selected: new Set([groups[0].key]), results, type: "alt", language: "Chinese" }).need.length, 1, "another language needs a new request");
  assert.equal(plan({ items: groups.slice(0, 1), selected: new Set([groups[0].key]), results, type: "ocr", language: "English" }).need.length, 1, "tasks are separate");
  assert.equal(plan({ items: [{ key: "x", fileKey: "file:a:1:1" }], selected: new Set(["x"]), results: { [resultKey("file:a:1:1", "English", "alt")]: {} }, type: "alt", language: "English" }).allReused, true);
  assert.equal(contentKeyOf({ key: "x", src: "https://s" }), "https://s");
  assert.equal(taskKey("social"), "text");
  assert.equal(taskKey("qa", "  What? "), "qa:What?");
});

test("retry policy reuses the idempotency key only when the previous outcome is unknown", () => {
  const key = "3f2b9c1e-7a4d-4b0a-9c2f-1d5e6a7b8c9d";
  for (const kind of ["ambiguous", "in-progress", "aborted"]) assert.equal(nextIdempotencyKey(key, { kind }), key, kind);
  for (const kind of ["failed", "blocked", "balance", "pro", "auth", "rate", "upload"]) assert.notEqual(nextIdempotencyKey(key, { kind }), key, kind);
  assert.notEqual(nextIdempotencyKey(key, null), key, "a fresh attempt after success gets a new key");
  assert.match(nextIdempotencyKey(null, { kind: "ambiguous" }), /^[0-9a-f-]{36}$/);
});

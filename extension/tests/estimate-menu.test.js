import test from "node:test";
import assert from "node:assert/strict";
import { estimatePlan } from "../lib/estimate.js";
import { placeMenu, MENU_MIN_WIDTH, MENU_MARGIN } from "../lib/menu.js";

const planned = (chosen, need) => ({ chosen: Array.from({ length: chosen }, (_, i) => ({ key: `k${i}` })), need: Array.from({ length: need }, (_, i) => ({ key: `k${i}` })) });

test("estimate is keyed by the number of images that still need generating: a response that re-renders asks for nothing again", () => {
  const first = estimatePlan({ planned: planned(2, 2), estimate: null, pending: null, scheduled: null });
  assert.deepEqual(first, { action: "request", key: "2", count: 2 });
  // The response came back and the panel re-rendered with the same plan: keep, never request.
  assert.deepEqual(estimatePlan({ planned: planned(2, 2), estimate: { key: "2" }, pending: null, scheduled: null }), { action: "keep", key: "2" });
  // Scheduled (debounced) or in flight for the same count: reused rather than duplicated.
  assert.deepEqual(estimatePlan({ planned: planned(2, 2), estimate: null, pending: { key: "2" }, scheduled: null }), { action: "keep", key: "2" });
  assert.deepEqual(estimatePlan({ planned: planned(2, 2), estimate: null, pending: null, scheduled: "2" }), { action: "keep", key: "2" });
  // The plan changed: ask once for the new count.
  assert.deepEqual(estimatePlan({ planned: planned(3, 1), estimate: { key: "2" }, pending: null, scheduled: null }), { action: "request", key: "1", count: 1 });
});

test("estimate: nothing selected clears the stored answer once; every image reused still asks for one", () => {
  assert.deepEqual(estimatePlan({ planned: planned(0, 0), estimate: null, pending: null, scheduled: null }), { action: "keep" });
  assert.deepEqual(estimatePlan({ planned: planned(0, 0), estimate: { key: "1" }, pending: null, scheduled: null }), { action: "clear" });
  assert.deepEqual(estimatePlan({ planned: planned(2, 0), estimate: null, pending: null, scheduled: null }), { action: "request", key: "1", count: 1 });
});

test("estimate: a failed answer counts as the answer for that count (no retry loop on a network error)", () => {
  assert.deepEqual(estimatePlan({ planned: planned(1, 1), estimate: { key: "1", failed: true }, pending: null, scheduled: null }), { action: "keep", key: "1" });
  assert.deepEqual(estimatePlan({ planned: planned(2, 2), estimate: { key: "1", failed: true }, pending: null, scheduled: null }), { action: "request", key: "2", count: 2 });
});

test("menu opens below a left-aligned trigger, at least the minimum width, and a right-aligned trigger right-aligns the menu", () => {
  const viewport = { width: 360, height: 700 };
  const below = placeMenu({ trigger: { left: 16, right: 176, top: 300, bottom: 338, width: 160 }, viewport, align: "start" });
  assert.deepEqual(below, { left: 16, width: MENU_MIN_WIDTH, maxHeight: 700 - 338 - 6 - MENU_MARGIN, above: false, top: 344, bottom: null });
  const end = placeMenu({ trigger: { left: 190, right: 344, top: 300, bottom: 338, width: 154 }, viewport, align: "end" });
  assert.equal(end.left, 344 - MENU_MIN_WIDTH, "right edge stays on the trigger's right edge");
  assert.equal(end.top, 344);
});

test("menu flips above a trigger whose content does not fit below, and is capped to the room on that side", () => {
  const viewport = { width: 320, height: 480 };
  // Seven options (≈310 px) under a trigger at y=300: 128 px below, 286 px above → above, capped to 286.
  const tall = placeMenu({ trigger: { left: 14, right: 306, top: 300, bottom: 338, width: 292 }, viewport, align: "start", menuHeight: 310 });
  assert.equal(tall.above, true);
  assert.equal(tall.top, null);
  assert.equal(tall.bottom, 480 - 300 + 6);
  assert.equal(tall.maxHeight, 300 - 6 - MENU_MARGIN);
  // Four options (≈165 px) fit in the 128 px below? No — but a short menu (100 px) stays below even if more room is above.
  const stays = placeMenu({ trigger: { left: 14, right: 306, top: 300, bottom: 338, width: 292 }, viewport, align: "start", menuHeight: 100 });
  assert.equal(stays.above, false);
  assert.equal(stays.maxHeight, 480 - 338 - 6 - MENU_MARGIN);
  // Never taller than the site's menu even with room to spare.
  assert.equal(placeMenu({ trigger: { left: 14, right: 306, top: 100, bottom: 138, width: 292 }, viewport: { width: 320, height: 1200 }, align: "start", menuHeight: 900 }).maxHeight, 440);
});

test("menu never leaves the viewport: narrow trigger near an edge is shifted in and clamped to the panel width", () => {
  const viewport = { width: 300, height: 700 };
  const placed = placeMenu({ trigger: { left: 250, right: 292, top: 100, bottom: 138, width: 42 }, viewport, align: "start" });
  assert.equal(placed.width, MENU_MIN_WIDTH);
  assert.equal(placed.left, 300 - MENU_MARGIN - MENU_MIN_WIDTH, "shifted left so the right edge keeps the margin");
  const tiny = placeMenu({ trigger: { left: 0, right: 100, top: 100, bottom: 138, width: 100 }, viewport: { width: 150, height: 700 }, align: "start" });
  assert.equal(tiny.width, 150 - 2 * MENU_MARGIN, "clamped to the viewport");
  assert.equal(tiny.left, MENU_MARGIN);
});

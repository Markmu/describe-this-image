import test from "node:test";
import assert from "node:assert/strict";
import { trackToolEvent } from "../tool-events";

test("public tool events reach GA4 and PVUV independently", () => {
  const calls: unknown[] = [];
  const record = (...args: unknown[]) => calls.push(args);
  const blocked = () => { throw new Error("analytics blocked"); };
  const browser = { gtag: record, pvuv: record };
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  try {
    trackToolEvent("image_success", "batch");
    browser.gtag = blocked;
    trackToolEvent("begin_checkout", "starter");
    Object.assign(browser, { gtag: record, pvuv: blocked });
    trackToolEvent("image_failure", "description");
    assert.deepEqual(calls, [
      ["event", "image_success", { tool_action: "batch" }],
      ["event", "image_success", { tool_action: "batch" }],
      ["event", "begin_checkout", { tool_action: "starter" }],
      ["event", "image_failure", { tool_action: "description" }],
    ]);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});

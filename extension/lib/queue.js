import { FATAL_KINDS, rowStatusFor } from "./plan.js";

/**
 * Sequential batch runner. `process(item)` performs one generation and resolves with the
 * result; `isStopped()` is checked before each item so Stop cancels queued items while the
 * in-flight request finishes and is recorded. Nothing here retries on its own.
 */
export async function runQueue({ items, process, isStopped = () => false, onUpdate = () => {} }) {
  const summary = { done: 0, failed: 0, blocked: 0, cancelled: 0 };
  let halted = false;
  for (const item of items) {
    if (halted || isStopped()) {
      summary.cancelled++;
      onUpdate(item, { status: "cancelled" });
      continue;
    }
    onUpdate(item, { status: "running" });
    try {
      const result = await process(item);
      summary.done++;
      onUpdate(item, { status: "done", result });
    } catch (error) {
      const status = rowStatusFor(error);
      summary[status]++;
      onUpdate(item, { status, error });
      if (FATAL_KINDS.has(error?.kind)) halted = true;
    }
  }
  return summary;
}

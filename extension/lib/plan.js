// Cost planning and retry policy. All pure so the acceptance scenarios can be unit-tested.
import { taskKey } from "./languages.js";

export const DEFAULT_CREDITS_PER_IMAGE = 10;

/** Identity of a result: same tab, same image content, language and task, and the result is still in memory. */
export function resultKey(contentKey, language, type, question = "") {
  return `${contentKey}|${language}|${taskKey(type, question)}`;
}

export function contentKeyOf(image) {
  return image.fileKey ?? image.src ?? image.key;
}

export function plan({ items, selected, results, type, language, question, creditsPerImage = DEFAULT_CREDITS_PER_IMAGE }) {
  const chosen = items.filter(item => selected.has(item.key));
  const reuse = [], need = [];
  for (const item of chosen) (results[resultKey(contentKeyOf(item), language, type, question)] ? reuse : need).push(item);
  return { chosen, reuse, need, credits: need.length * creditsPerImage, creditsPerImage, allReused: chosen.length > 0 && need.length === 0 };
}

/**
 * Which idempotency key the next attempt uses. If the previous attempt's outcome is unknown
 * (no response, timeout, or still processing) the same key is reused so the server replays
 * the stored result instead of charging again; any definite failure starts a new request.
 */
export function nextIdempotencyKey(previousKey, error) {
  if (error && ["ambiguous", "in-progress", "aborted"].includes(error.kind)) return previousKey ?? crypto.randomUUID();
  return crypto.randomUUID();
}

/** Kinds after which the rest of a batch must not start; remaining items are cancelled, never restarted silently. */
export const FATAL_KINDS = new Set(["auth", "balance", "pro", "permission"]);

export function rowStatusFor(error) {
  if (!error) return "failed";
  return error.kind === "blocked" ? "blocked" : "failed";
}

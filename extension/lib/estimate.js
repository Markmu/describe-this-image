// When page-images (batch) mode asks the server for a cost estimate. The answer depends only on how
// many images still need generating, so requests are keyed by that count: a response that re-renders
// the panel asks for nothing again, and a request already scheduled or in flight for the same count
// is reused. Before this rule every render scheduled a new request and every response rendered again,
// so the panel rebuilt its controls about twice a second and any open menu closed at once.

/**
 * @param planned   result of plan(): `chosen` (selected) and `need` (not reusable this session)
 * @param estimate  the estimate stored for this tab ({ key }) or null
 * @param pending   a request in flight ({ key }) or null
 * @param scheduled the key of a debounced request not sent yet, or null
 * @returns { action: "request", key, count } | { action: "clear" } | { action: "keep" }
 */
export function estimatePlan({ planned, estimate, pending, scheduled }) {
  if (!planned.chosen.length) return { action: estimate ? "clear" : "keep" };
  const key = String(Math.max(1, planned.need.length));
  if (estimate?.key === key || pending?.key === key || scheduled === key) return { action: "keep", key };
  return { action: "request", key, count: Number(key) };
}

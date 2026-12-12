type ToolEvent = "image_request" | "image_success" | "image_failure" | "begin_checkout";

// Keep event parameters independent of user content and upload URLs.
export function trackToolEvent(event: ToolEvent, action: string) {
  if (typeof window === "undefined") return;
  const analytics = window as Window & {
    gtag?: (type: "event", name: ToolEvent, params: { tool_action: string }) => void;
  };
  try {
    analytics.gtag?.("event", event, { tool_action: action });
  } catch {
    // A blocked analytics script must never interrupt checkout or generation.
  }
}

type ToolEvent = "image_request" | "image_success" | "image_failure" | "begin_checkout";

// Keep event parameters independent of user content and upload URLs.
export function trackToolEvent(event: ToolEvent, action: string) {
  if (typeof window === "undefined") return;
  type Track = (type: "event", name: ToolEvent, params: { tool_action: string }) => void;
  const analytics = window as Window & { gtag?: Track; pvuv?: Track };
  for (const provider of ["gtag", "pvuv"] as const) {
    try {
      analytics[provider]?.("event", event, { tool_action: action });
    } catch {
      // Keep failures isolated from the other provider and the tool.
    }
  }
}

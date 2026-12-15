// These functions are serialized by chrome.scripting.executeScript({ func }) and run in the
// page's isolated world. They must not reference anything outside their own body.

/** Raw `document.images` descriptors in document order; classification happens in lib/scan.js. */
export function collectRawImages() {
  const raw = [];
  const list = document.images;
  for (let index = 0; index < list.length; index++) {
    const img = list[index];
    const rect = img.getBoundingClientRect();
    const style = getComputedStyle(img);
    raw.push({
      index,
      src: img.currentSrc || img.src || "",
      alt: img.hasAttribute("alt") ? img.getAttribute("alt") : null,
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      renderedWidth: Math.round(rect.width),
      renderedHeight: Math.round(rect.height),
      visible: style.visibility !== "hidden" && style.display !== "none" && rect.width > 0 && rect.height > 0,
    });
  }
  return { raw, url: location.href, host: location.host, title: document.title };
}

/**
 * Reads image bytes from the page context (CORS applies exactly as for the page itself).
 * Resolves { ok: false, reason } instead of throwing so the panel can offer a local file instead.
 */
export async function fetchImageAsDataURL(url, maxBytes) {
  try {
    if (url.startsWith("data:")) {
      const blob = await (await fetch(url)).blob();
      if (blob.size > maxBytes) return { ok: false, reason: "too-large" };
      return { ok: true, dataUrl: url, type: blob.type.split(";")[0].toLowerCase(), size: blob.size };
    }
    const response = await fetch(url, {
      credentials: "same-origin", mode: "cors", cache: "force-cache", redirect: "follow",
      referrerPolicy: "strict-origin-when-cross-origin", signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) { await response.body?.cancel(); return { ok: false, reason: "http", status: response.status }; }
    if (Number(response.headers.get("content-length")) > maxBytes) { await response.body?.cancel(); return { ok: false, reason: "too-large" }; }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); return { ok: false, reason: "too-large" }; }
      chunks.push(value);
    }
    const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { ok: true, dataUrl: `data:${type || "application/octet-stream"};base64,${btoa(binary)}`, type, size };
  } catch (error) {
    return { ok: false, reason: error?.name === "TimeoutError" ? "timeout" : "fetch" };
  }
}

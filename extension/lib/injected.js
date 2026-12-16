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

/**
 * Point-and-click image picker: hovering outlines the image under the pointer, clicking reports it, Esc cancels.
 * Nothing is sent anywhere on cancel. `tip` is the hint shown at the top of the page, already in the interface
 * language the user chose (a content-script file could only use the browser's locale).
 */
export function startPicker(tip) {
  if (globalThis.__dtiPicker?.active) globalThis.__dtiPicker.finish({ ok: false, reason: "restart" });
  const state = { active: true, hovered: null, finish: null };
  globalThis.__dtiPicker = state;

  const overlay = document.createElement("div");
  overlay.setAttribute("data-dti-picker", "outline");
  Object.assign(overlay.style, {
    position: "fixed", left: "0", top: "0", width: "0", height: "0", display: "none", pointerEvents: "none",
    boxSizing: "border-box", zIndex: "2147483647", borderRadius: "4px",
    boxShadow: "0 0 0 3px #18bc42, 0 0 0 1px rgba(255,255,255,.6) inset", margin: "0", padding: "0",
    border: "0", background: "transparent", transform: "none", animation: "none", transition: "none",
  });
  const hint = document.createElement("div");
  hint.setAttribute("data-dti-picker", "tip");
  Object.assign(hint.style, {
    position: "fixed", top: "14px", left: "50%", transform: "translateX(-50%)", zIndex: "2147483647", pointerEvents: "none",
    background: "#1a1a1a", color: "#eeece7", font: "500 13px/1.4 -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans', 'Malgun Gothic', 'Microsoft YaHei', sans-serif",
    padding: "8px 14px", borderRadius: "0", boxShadow: "none", margin: "0", letterSpacing: "normal", textTransform: "none", whiteSpace: "nowrap",
  });
  hint.textContent = tip;
  const root = document.documentElement;
  root.appendChild(overlay);
  root.appendChild(hint);

  function outline(img) {
    const rect = img.getBoundingClientRect();
    Object.assign(overlay.style, { display: "block", left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  }
  function onOver(event) {
    const img = event.target instanceof HTMLImageElement && (event.target.currentSrc || event.target.src) ? event.target : null;
    state.hovered = img;
    if (img) outline(img); else overlay.style.display = "none";
  }
  function onClick(event) {
    if (!state.hovered) return;
    event.preventDefault();
    event.stopPropagation();
    const img = state.hovered;
    state.finish({
      ok: true, src: img.currentSrc || img.src, alt: img.hasAttribute("alt") ? img.getAttribute("alt") : null,
      width: img.naturalWidth, height: img.naturalHeight,
    });
  }
  function onKey(event) {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); state.finish({ ok: false, reason: "cancelled" }); }
  }
  function onLeave() { state.finish({ ok: false, reason: "cancelled" }); }

  const timer = setTimeout(() => state.finish({ ok: false, reason: "timeout" }), 120_000);
  state.finish = result => {
    if (!state.active) return;
    state.active = false;
    clearTimeout(timer);
    document.removeEventListener("mousemove", onOver, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pagehide", onLeave);
    overlay.remove();
    hint.remove();
    if (result.ok || result.reason === "cancelled") {
      try { chrome.runtime.sendMessage({ type: "dti:pick-result", result }, () => void chrome.runtime.lastError); } catch { /* extension context gone */ }
    }
  };

  document.addEventListener("mousemove", onOver, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("pagehide", onLeave);
}

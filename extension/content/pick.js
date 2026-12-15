// Point-and-click image picker, injected on demand into the active tab. Hovering outlines the
// image under the pointer; clicking reports it, Esc cancels. Nothing is sent anywhere on cancel.
(() => {
  if (globalThis.__dtiPicker?.active) globalThis.__dtiPicker.finish({ ok: false, reason: "restart" });
  const state = { active: true, hovered: null, finish: null };
  globalThis.__dtiPicker = state;

  const overlay = document.createElement("div");
  overlay.setAttribute("data-dti-picker", "outline");
  Object.assign(overlay.style, {
    position: "fixed", left: "0", top: "0", width: "0", height: "0", display: "none", pointerEvents: "none",
    boxSizing: "border-box", zIndex: "2147483647", borderRadius: "4px",
    boxShadow: "0 0 0 3px #2466b5, 0 0 0 1px rgba(255,255,255,.6) inset", margin: "0", padding: "0",
    border: "0", background: "transparent", transform: "none", animation: "none", transition: "none",
  });
  const tip = document.createElement("div");
  tip.setAttribute("data-dti-picker", "tip");
  Object.assign(tip.style, {
    position: "fixed", top: "14px", left: "50%", transform: "translateX(-50%)", zIndex: "2147483647", pointerEvents: "none",
    background: "#1e211f", color: "#fff", font: "500 13px/1.4 -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif",
    padding: "8px 14px", borderRadius: "999px", boxShadow: "0 6px 24px rgba(0,0,0,.25)", margin: "0", letterSpacing: "normal", textTransform: "none",
  });
  tip.textContent = chrome.i18n.getMessage("pickTip") || "Click an image to select it · Esc to cancel";
  const root = document.documentElement;
  root.appendChild(overlay);
  root.appendChild(tip);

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
    tip.remove();
    if (result.ok || result.reason === "cancelled") {
      try { chrome.runtime.sendMessage({ type: "dti:pick-result", result }, () => void chrome.runtime.lastError); } catch { /* extension context gone */ }
    }
  };

  document.addEventListener("mousemove", onOver, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("pagehide", onLeave);
})();

// Pure helpers for the page-image scan. The content-script part only collects raw
// descriptors in document order; deciding what is skipped and how duplicates merge happens here.
import { extensionForType } from "./languages.js";

/**
 * @param raw descriptors collected from `document.images` in document order:
 *   { index, src, alt, complete, naturalWidth, naturalHeight, renderedWidth, renderedHeight, visible }
 *   `alt` is null when the attribute is missing and "" when it is present but empty.
 */
export function classifyImages(raw) {
  const skipped = { notLoaded: 0, zeroSize: 0, hidden: 0 };
  const images = [];
  for (const item of raw) {
    if (!item.complete) { skipped.notLoaded++; continue; }
    if (!item.naturalWidth || !item.naturalHeight) { skipped.zeroSize++; continue; }
    if (!item.visible || !item.renderedWidth || !item.renderedHeight) { skipped.hidden++; continue; }
    if (!item.src) { skipped.zeroSize++; continue; }
    images.push({ index: item.index, src: item.src, alt: item.alt, width: item.naturalWidth, height: item.naturalHeight });
  }
  return { images, skipped, skippedTotal: skipped.notLoaded + skipped.zeroSize + skipped.hidden };
}

export function altStateOf(alts) {
  if (alts.some(alt => alt === null || alt === undefined)) return "missing";
  if (alts.every(alt => typeof alt === "string" && alt.trim() === "")) return "empty";
  return "present";
}

/** Same resource (identical currentSrc) → one request; every position keeps its own alt and file name. */
export function groupImages(images) {
  const groups = new Map();
  for (const image of images) {
    let group = groups.get(image.src);
    if (!group) {
      group = { key: image.src, src: image.src, width: image.width, height: image.height, occurrences: [], altState: "empty" };
      groups.set(image.src, group);
    }
    group.occurrences.push({ index: image.index, alt: image.alt, fileName: fileNameFor(image.src) });
  }
  for (const group of groups.values()) group.altState = altStateOf(group.occurrences.map(occurrence => occurrence.alt));
  return [...groups.values()];
}

/** Images without an alt attribute are selected by default; empty alt may be decorative and is left to the user. */
export function defaultSelection(groups) {
  return new Set(groups.filter(group => group.altState === "missing").map(group => group.key));
}

export function fileNameFor(src, type) {
  let name = "";
  if (typeof src === "string" && !src.startsWith("data:")) {
    try { name = decodeURIComponent(new URL(src, "https://placeholder.invalid").pathname.split("/").pop() || ""); } catch { name = ""; }
  }
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 120);
  if (!name || !/\.[a-z0-9]{2,5}$/i.test(name)) name = `${name || "image"}.${extensionForType(type) ?? "jpg"}`;
  return name;
}

/** Finds the descriptor of the image the user right-clicked (src attribute or currentSrc). */
export function matchBySrc(images, srcUrl) {
  return images.find(image => image.src === srcUrl) ?? images.find(image => image.src.split("#")[0] === srcUrl.split("#")[0]) ?? null;
}

// Side panel: all UI state is per tab and in memory (plus chrome.storage.session for small
// text), so nothing carries over to another tab or page. Image bytes never leave this page
// except in the upload the user starts.
import { CONFIG } from "./config.js";
import { UI_LANGUAGES, isUiLanguage, detectUiLanguage, normalizeUiLanguage, browserLanguage, translate, errorText } from "./lib/i18n.js";
import { LANGUAGES, ORDINARY_TYPES, SINGLE_TYPES, TASK_TYPES, LANGUAGE_OUTPUTS, MAX_QUESTION_LENGTH, MAX_BATCH, MAX_IMAGE_BYTES, isSupportedType, batchType } from "./lib/languages.js";
import { classifyImages, groupImages, defaultSelection, fileNameFor, matchBySrc } from "./lib/scan.js";
import { buildCsv, downloadCsv } from "./lib/csv.js";
import { plan, resultKey, contentKeyOf, nextIdempotencyKey } from "./lib/plan.js";
import { runQueue } from "./lib/queue.js";
import { estimatePlan } from "./lib/estimate.js";
import { placeMenu, menuWidth, MENU_MIN_WIDTH, MENU_UI_MIN_WIDTH, MENU_MAX_HEIGHT, MENU_UI_MAX_HEIGHT } from "./lib/menu.js";
import { ApiError, getAuth, exchangeCode, revoke, session as fetchSession, estimate, createUpload, describe, putObject, requestHostPermission, hasStoragePermission, requestStoragePermission, authorizeUrl } from "./lib/api.js";
import { STORAGE_HOST_PATTERNS } from "./config.js";
import { collectRawImages, fetchImageAsDataURL, startPicker } from "./lib/injected.js";

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const ICONS = {
  one: "M3 4h18v16H3z M3 16l6-6 5 5 3-3 4 4 M16 8h1",
  many: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  copy: "M8 8h12v13H8z M4 16H3V3h12v1",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  pick: "M4 10V4h6m4 0h6v6M4 14v6h6m5-5 5 6m-9-10 9 3-5 2-2 4z",
  chevron: "m6 9 6 6 6-6",
  check: "m5 12 5 5 9-10",
};
const icon = (name, className = "") => `<svg viewBox="0 0 24 24" aria-hidden="true"${className ? ` class="${className}"` : ""}><path d="${ICONS[name]}"/></svg>`;
const RESTRICTED_PREFIXES = ["chrome://", "chrome-extension://", "https://chromewebstore.google.com/", "https://chrome.google.com/webstore/", "edge://", "about:", "view-source:", "devtools://", "brave://", "opera://"];

const state = {
  // The interface language is fixed by init() before the first render: a saved choice, else the browser's language.
  ui: "en", t: translate("en"),
  session: null, authState: "unknown", // "in" | "out" | "expired"
  prefs: { type: "alt", language: "English" },
  tabId: null, tab: { url: null, restricted: false },
  mode: "single",
  tabs: new Map(), bytes: new Map(),
  busy: false, connecting: false, permissionDenied: false, storageDenied: false, serviceError: null, pickingFor: null, toastTimer: null,
  // Open dropdown: { field: "type" | "language", active, search, searchAt }. The menu itself lives outside #content so re-renders cannot remove it.
  menu: null,
  // Estimate bookkeeping (see lib/estimate.js): the debounced timer, the key it will ask for, the request in flight and its sequence number.
  estimateTimer: null, estimateScheduled: null, estimateRequest: null, estimateSeq: 0,
};
const t = (key, params) => state.t(key, params);
const ts = () => state.tabs.get(state.tabId) ?? null;
const creditsPerImage = () => state.session?.limits?.creditsPerImage ?? 10;
const menuTitle = () => t("contextMenuTitle");
const scanMenuTitle = () => t("contextMenuScan");

function newTabState() {
  return { pageUrl: null, single: { image: null, pageError: null, fetchError: null, problem: null, question: "", key: null, lastError: null, controller: null }, batch: null, results: {} };
}
function tabState() {
  if (!state.tabs.has(state.tabId)) state.tabs.set(state.tabId, newTabState());
  return state.tabs.get(state.tabId);
}
const stateKey = tabId => `state:${tabId}`;
async function persist() {
  if (!state.tabId) return;
  const current = ts();
  const stored = { pageUrl: current.pageUrl, results: current.results,
    single: { ...current.single, image: current.single.image ? { ...current.single.image, blob: undefined, dataUrl: current.single.image.from === "file" ? undefined : current.single.image.dataUrl } : null, controller: undefined },
    batch: current.batch ? { ...current.batch, selected: [...(current.batch.selected ?? [])], controller: undefined, overrides: undefined } : null };
  // Chrome serializes session values as JSON. Errors are kept as kind/code (plus a fetch reason), so the text is
  // worded in whatever interface language is active when it is shown.
  const errorInfo = error => error instanceof Error ? { message: error.message, kind: error.kind, code: error.code, fetch: error.fetch ?? undefined } : error;
  stored.single.lastError = errorInfo(stored.single.lastError);
  if (stored.batch) stored.batch.error = errorInfo(stored.batch.error);
  await chrome.storage.session.set({ [stateKey(state.tabId)]: stored }).catch(() => {});
}
async function restore(tabId) {
  const stored = (await chrome.storage.session.get(stateKey(tabId)))[stateKey(tabId)];
  if (!stored) return;
  state.tabs.set(tabId, { ...newTabState(), ...stored, results: stored.results ?? {},
    single: { ...newTabState().single, ...(stored.single ?? {}) },
    batch: stored.batch ? { ...newTabState().batch, ...stored.batch, selected: new Set(stored.batch.selected ?? []), rows: stored.batch.rows ?? {}, keys: stored.batch.keys ?? {}, overrides: {}, running: false, controller: null } : null });
}
function resetTab(tabId) {
  state.tabs.delete(tabId);
  for (const key of [...state.bytes.keys()]) if (key.startsWith(`${tabId}:`)) state.bytes.delete(key);
}

// ---------- tab resolution and isolation ----------
const isExtensionPage = url => Boolean(url?.startsWith("chrome-extension://"));
const isRestricted = url => RESTRICTED_PREFIXES.some(prefix => url?.startsWith(prefix));
const isFileUrl = url => Boolean(url?.startsWith("file:"));
async function currentTab() {
  const wanted = Number(new URLSearchParams(location.search).get("tabId"));
  if (Number.isInteger(wanted) && wanted > 0) return chrome.tabs.get(wanted).catch(() => null);
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!active) return null;
  // When this page itself runs as a tab (test harness), pick the other tab in the window.
  if (isExtensionPage(active.url) || active.id === chrome.tabs.TAB_ID_NONE) {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    return tabs.find(tab => !isExtensionPage(tab.url) && tab.id !== active.id) ?? null;
  }
  return active;
}
async function switchTab(tab) {
  const previous = ts();
  if (previous && state.tabId !== tab?.id) await persist();
  closeContentMenu(); // another tab's state is shown now; an output menu belongs to the view it was opened in
  state.tabId = tab?.id ?? null;
  state.tab = { url: tab?.url ?? null, restricted: isRestricted(tab?.url), file: isFileUrl(tab?.url), title: tab?.title ?? null };
  if (tab?.id) await restore(tab.id);
  // The page this state was collected on is gone: never carry images or results over.
  if (ts()?.pageUrl && state.tab.url && ts().pageUrl !== state.tab.url) resetTab(state.tabId);
  if (tab?.id) tabState();
  render();
}

// ---------- page scripting ----------
class PageAccessError extends Error { constructor(kind) { super(kind); this.kind = kind; } }
function pageErrorKind(error) {
  const message = String(error?.message ?? error);
  if (/chrome:\/\/|extensions gallery|web store|devtools:\/\/|edge:\/\/|about:/i.test(message)) return "restricted";
  if (/manifest must request permission|cannot access|not allowed/i.test(message)) return state.tab.restricted ? "restricted" : state.tab.file ? "file" : "no-access";
  if (/frame|no tab|removed|closed|cannot find/i.test(message)) return "gone";
  return "unknown";
}
async function runInTab({ func, args = [], files } = {}) {
  if (!state.tabId) throw new PageAccessError("no-tab");
  let injected;
  try {
    injected = await chrome.scripting.executeScript({ target: { tabId: state.tabId }, ...(files ? { files } : { func, args }) });
  } catch (error) { throw new PageAccessError(pageErrorKind(error)); }
  return injected?.[0]?.result;
}

// ---------- images ----------
async function loadBytes(image) {
  if (image.blob) return { blob: image.blob, type: image.type, size: image.size, dataUrl: image.dataUrl };
  const cacheKey = `${state.tabId}:${contentKeyOf(image)}`;
  const cached = state.bytes.get(cacheKey);
  if (cached) return cached;
  const fetched = await runInTab({ func: fetchImageAsDataURL, args: [image.src, MAX_IMAGE_BYTES] });
  if (!fetched?.ok) throw Object.assign(new Error(fetched?.reason ?? "fetch"), { kind: "fetch", reason: fetched?.reason ?? "fetch" });
  if (!isSupportedType(fetched.type)) throw Object.assign(new Error("type"), { kind: "fetch", reason: "type" });
  const blob = await (await fetch(fetched.dataUrl)).blob();
  const entry = { blob, type: fetched.type, size: blob.size, dataUrl: fetched.dataUrl };
  state.bytes.set(cacheKey, entry);
  return entry;
}
function fileToImage(file) {
  const key = `file:${file.name}:${file.size}:${file.lastModified}`;
  const url = URL.createObjectURL(file);
  return { key, fileKey: key, src: url, dataUrl: url, blob: file, type: file.type, size: file.size, alt: null, width: 0, height: 0, fileName: file.name, from: "file" };
}
const fetchError = reason => ({ kind: "failed", fetch: reason });
async function selectImage(image) {
  const current = tabState();
  current.single = { ...newTabState().single, image };
  if (image.blob) state.bytes.set(`${state.tabId}:${contentKeyOf(image)}`, { blob: image.blob, type: image.type, size: image.size, dataUrl: image.dataUrl });
  else if (image.src) {
    try { await loadBytes(image); }
    catch (error) { if (ts()?.single.image === image) current.single.fetchError = error.reason ?? "fetch"; }
  }
  await persist();
  render();
}

// ---------- generation ----------
async function generate({ image, language, type, question, batch, key, signal }) {
  const { blob, type: mimeType } = await loadBytes(image);
  if (!isSupportedType(mimeType)) throw new ApiError(t("imageType"), { kind: "failed", code: "IMAGE_TYPE" });
  if (blob.size > MAX_IMAGE_BYTES) throw new ApiError(t("imageTooLarge"), { kind: "failed", code: "IMAGE_TOO_LARGE" });
  const ticket = await createUpload(mimeType, blob.size, batch);
  await putObject(ticket.url, ticket.headers, blob, signal);
  const task = ORDINARY_TYPES.includes(type) ? undefined : type;
  const data = await describe({ uploadToken: ticket.uploadToken, language, batch, task, question: task === "qa" ? question : undefined, idempotencyKey: key }, signal);
  if (typeof data.remaining === "number" && state.session?.usage) state.session.usage = { ...state.session.usage, remaining: data.remaining };
  if (data.outputs) return { kind: "outputs", outputs: data.outputs, language: data.language, type, question, replayed: Boolean(data.replayed) };
  if (typeof data.text === "string") return { kind: "text", text: data.text, language: data.language, type, question, replayed: Boolean(data.replayed) };
  throw new ApiError(t("serviceUnavailable"), { kind: "ambiguous" });
}
function questionProblem(type, question) {
  if (type !== "qa") return null;
  const trimmed = (question ?? "").trim();
  return !trimmed || trimmed.length > MAX_QUESTION_LENGTH ? t("questionRequired") : null;
}
async function refreshSession() {
  const auth = await getAuth();
  if (!auth) { state.authState = "out"; state.session = null; return; }
  try {
    state.session = await fetchSession();
    state.authState = "in"; state.serviceError = null; state.permissionDenied = false;
  } catch (error) {
    if (error instanceof ApiError && error.kind === "auth") { state.authState = "expired"; state.session = null; }
    else if (error instanceof ApiError && error.kind === "permission") { state.authState = "out"; state.session = null; state.permissionDenied = true; }
    else { state.authState = state.session ? "in" : "out"; state.serviceError = error ?? Object.assign(new Error(t("serviceUnavailable")), { kind: "failed" }); }
  }
}
async function ensureSignedIn() {
  if (state.authState === "in") return true;
  if (state.authState === "expired") return false;
  await refreshSession();
  return state.authState === "in";
}
/** Storage host permission for the exact R2 host, requested inside the Generate click (a user gesture). */
async function ensureStoragePermission() {
  if (await hasStoragePermission()) { state.storageDenied = false; return true; }
  const granted = await requestStoragePermission();
  state.storageDenied = !granted;
  if (!granted) render();
  return granted;
}

/** Server-side estimate; the button label and the Pro/insufficient states come from it. Requested only when
 * the number of images that still need generating changes (lib/estimate.js) — never merely because the panel
 * rendered. A response re-renders, so requesting on every render looped forever and rebuilt the controls.
 * Responses are tied to the tab and the request that produced them: a late answer never lands in another
 * tab's state and never overwrites a newer answer. */
function refreshEstimate() {
  const current = ts();
  if (state.authState !== "in" || state.busy || state.mode !== "batch" || !current?.batch?.scanned) return;
  const next = estimatePlan({ planned: batchPlan(), estimate: current.batch.estimate, pending: state.estimateRequest, scheduled: state.estimateScheduled });
  if (next.action === "clear") { current.batch.estimate = null; render(); return; }
  if (next.action !== "request") return;
  clearTimeout(state.estimateTimer);
  state.estimateScheduled = next.key;
  state.estimateTimer = setTimeout(async () => {
    state.estimateTimer = null;
    state.estimateScheduled = null;
    if (state.mode !== "batch" || state.busy || !ts()?.batch?.scanned) return;
    const tabId = state.tabId;
    const seq = ++state.estimateSeq;
    state.estimateRequest = { key: next.key, seq };
    let result;
    try { result = { ...await estimate(next.count, true), key: next.key }; }
    catch { result = { key: next.key, failed: true }; } // the run itself reports balance and Pro problems
    if (state.estimateRequest?.seq !== seq) return; // superseded by a request for another count
    state.estimateRequest = null;
    if (state.tabId !== tabId || !ts()?.batch?.scanned) return; // the user moved to another tab; this tab asks again when it is shown
    ts().batch.estimate = result;
    render();
  }, 350);
}

// ---------- single image flow ----------
async function generateSingle() {
  const current = ts();
  if (!current || state.busy) return;
  const { type, language } = state.prefs;
  const { image } = current.single;
  const question = current.single.question ?? "";
  current.single.problem = questionProblem(type, question);
  if (current.single.problem || !image) { render(); return; }
  // The lock is taken synchronously, before the first await: a second click while the permission request or the
  // sign-in check is still pending starts nothing (two generations sharing one idempotency key would race on the
  // website). Every early return below passes through the finally, which releases it.
  state.busy = true;
  const controller = new AbortController();
  current.single.controller = controller;
  render();
  try {
    if (!(await ensureStoragePermission())) return; // inside the click gesture, before any network call
    if (!(await ensureSignedIn())) return;
    Object.assign(current.single, { problem: null, lastError: null });
    const est = await estimate(1, false);
    if (!est.sufficient) throw new ApiError(t("insufficient"), { kind: "balance", code: "QUOTA_EXCEEDED" });
    current.single.key ??= crypto.randomUUID();
    const result = await generate({ image, language, type, question, batch: false, key: current.single.key, signal: controller.signal });
    current.results[resultKey(contentKeyOf(image), language, type, question)] = result;
  } catch (error) {
    current.single.key = nextIdempotencyKey(current.single.key, error);
    current.single.lastError = error?.kind === "fetch" ? fetchError(error.reason) : error;
  } finally {
    state.busy = false; current.single.controller = null;
    await persist();
    render();
  }
}

// ---------- page images flow ----------
async function scanPage({ auto = false } = {}) {
  const current = ts();
  if (!current || current.batch?.scanning || state.busy) return null;
  closeContentMenu(); // the list is replaced by the new scan
  current.batch = { ...(current.batch ?? {}), scanning: true, pageError: null, error: null };
  render();
  let collected;
  try {
    collected = await runInTab({ func: collectRawImages });
    if (!Array.isArray(collected?.raw)) throw new PageAccessError("unknown");
  }
  catch (error) {
    current.batch = { ...(current.batch ?? {}), scanning: false, scanned: false, pageError: error.kind ?? "unknown" };
    render();
    return null;
  }
  const { images, skipped, skippedTotal } = classifyImages(collected.raw);
  const groups = groupImages(images);
  const selected = defaultSelection(groups);
  let capped = false;
  if (selected.size > MAX_BATCH) { capped = true; for (const key of [...selected].slice(MAX_BATCH)) selected.delete(key); }
  const samePage = current.batch?.url === collected.url;
  const previous = samePage ? current.batch : null;
  current.pageUrl = collected.url;
  current.batch = { scanning: false, scanned: true, groups, selected, skipped, skippedTotal, host: collected.host, url: collected.url, capped,
    onlyMissing: previous?.onlyMissing ?? false, view: previous?.view ?? "select", rows: previous?.rows ?? {}, keys: previous?.keys ?? {}, overrides: previous?.overrides ?? {},
    stopped: false, summary: null, error: null, estimate: null, running: false, controller: null };
  await persist();
  render();
  if (!auto) toast(t("scanned", { n: groups.length }));
  void refreshEstimate();
  return current.batch;
}
function batchPlan() {
  const current = ts();
  const { type, language } = state.prefs;
  const empty = { chosen: [], reuse: [], need: [], credits: 0, creditsPerImage: creditsPerImage(), allReused: false };
  if (!current?.batch?.groups) return empty;
  return plan({ items: current.batch.groups, selected: current.batch.selected, results: current.results, type: batchType(type), language, question: "", creditsPerImage: creditsPerImage() });
}
const rowKey = (group, override) => resultKey(override ? contentKeyOf(override) : group.key, state.prefs.language, batchType(state.prefs.type), "");
function imageFor(group) {
  const override = ts().batch.overrides?.[group.key];
  return override ?? { key: group.key, src: group.src, fileName: group.occurrences[0].fileName };
}
async function generateRow(group, { batch = true, controller } = {}) {
  const current = ts();
  // Page-images mode offers only the four shared types. A task remembered from single-image mode (Q&A, prompt, OCR)
  // is shown as ALT and must also be sent as an ordinary generation: a batch Q&A request without a question is refused (400).
  const type = batchType(state.prefs.type);
  const { language } = state.prefs;
  current.batch.keys ??= {};
  current.batch.keys[group.key] ??= crypto.randomUUID();
  const override = current.batch.overrides?.[group.key];
  try {
    const result = await generate({ image: imageFor(group), language, type, question: "", batch, key: current.batch.keys[group.key], signal: controller?.signal });
    current.results[rowKey(group, override)] = result;
    return result;
  } catch (error) {
    current.batch.keys[group.key] = nextIdempotencyKey(current.batch.keys[group.key], error);
    throw error;
  }
}
async function runBatch({ onlyFailed = false } = {}) {
  const current = ts();
  if (!current?.batch || state.busy) return;
  const planned = batchPlan();
  const items = onlyFailed ? planned.chosen.filter(group => ["failed", "cancelled"].includes(current.batch.rows[group.key]?.status)) : planned.need;
  if (!items.length) { current.batch.view = "results"; render(); return; }
  state.busy = true; // synchronous lock before any await, as in generateSingle
  const controller = new AbortController();
  try {
    if (!(await ensureStoragePermission())) return; // inside the click gesture, before any network call
    if (!(await ensureSignedIn())) return;
    Object.assign(current.batch, { running: true, stopped: false, summary: null, error: null, view: "results", controller, runTotal: items.length, runKeys: items.map(group => group.key) });
    // Every queued item gets its row up front so progress reads "done / total" from the start.
    for (const group of items) if (!current.batch.rows[group.key] || current.batch.rows[group.key].status !== "done") current.batch.rows[group.key] = { status: "pending" };
    render();
    const est = await estimate(items.length, true);
    if (!est.canBatch) throw new ApiError(t("needPro"), { kind: "pro", code: "PRO_REQUIRED" });
    if (!est.sufficient) throw new ApiError(t("insufficient"), { kind: "balance", code: "QUOTA_EXCEEDED" });
    current.batch.summary = await runQueue({
      items,
      isStopped: () => current.batch.stopped,
      onUpdate: (group, update) => { current.batch.rows[group.key] = { ...(current.batch.rows[group.key] ?? {}), ...update }; render(); },
      process: group => generateRow(group, { controller }),
    });
  } catch (error) {
    current.batch.error = error;
    for (const group of items) if (!current.batch.rows[group.key]) current.batch.rows[group.key] = { status: "cancelled" };
  } finally {
    state.busy = false;
    Object.assign(current.batch, { running: false, controller: null });
    await persist();
    render();
  }
}
/** Explicit retry of one row. Only this row runs; nothing else restarts. */
async function retryRow(key) {
  const current = ts();
  const group = current?.batch?.groups.find(item => item.key === key);
  if (!group || state.busy || current.batch.rows[key]?.status === "blocked") return;
  if (current.results[rowKey(group, current.batch.overrides?.[key])]) { current.batch.rows[key] = { status: "done" }; render(); return; }
  state.busy = true; // synchronous lock before any await, as in generateSingle
  try {
    if (!(await ensureStoragePermission())) return; // inside the click gesture, before any network call
    if (!(await ensureSignedIn())) return;
    Object.assign(current.batch.rows, { [key]: { status: "running" } });
    current.batch.view = "results";
    render();
    const est = await estimate(1, true);
    if (!est.canBatch) throw new ApiError(t("needPro"), { kind: "pro", code: "PRO_REQUIRED" });
    if (!est.sufficient) throw new ApiError(t("insufficient"), { kind: "balance", code: "QUOTA_EXCEEDED" });
    await generateRow(group);
    current.batch.rows[key] = { status: "done" };
  } catch (error) {
    current.batch.rows[key] = { status: error?.kind === "blocked" ? "blocked" : "failed", error: error?.kind === "fetch" ? fetchError(error.reason) : error };
  } finally { state.busy = false; await persist(); render(); }
}

// ---------- CSV / copy ----------
function csvRows() {
  const current = ts();
  const rows = [];
  for (const group of current.batch.groups) {
    const result = current.results[rowKey(group, current.batch.overrides?.[group.key])];
    if (!result?.outputs) continue;
    for (const occurrence of group.occurrences) rows.push({ fileName: occurrence.fileName, originalAlt: occurrence.alt, language: result.language || state.prefs.language, outputs: result.outputs });
  }
  return rows;
}
function rowText(group) {
  const current = ts();
  const result = current.results[rowKey(group, current.batch.overrides?.[group.key])];
  const type = ORDINARY_TYPES.includes(state.prefs.type) ? state.prefs.type : "alt";
  return result ? (result.kind === "outputs" ? result.outputs[type] ?? "" : result.text) : "";
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast(t("copied")); }
  catch { toast(t("copyFailed")); }
}

// ---------- rendering ----------
function languages() {
  const outputs = state.session?.languages?.length ? state.session.languages : LANGUAGE_OUTPUTS;
  return outputs.map(output => ({ output, name: LANGUAGES.find(language => language.output === output)?.name ?? output }));
}
const typeName = type => t(`type${type[0].toUpperCase()}${type.slice(1)}`);
const credits = () => t("creditsSuffix", { n: "" }).trim();
function renderHeader() {
  const usage = state.session?.usage;
  const label = state.authState === "in" && typeof usage?.remaining === "number"
    ? `${usage.isPro ? t("proCredits", { n: usage.remaining }) : t("credits", { n: usage.remaining })}` : "";
  $("account").innerHTML = (state.authState === "in"
    ? `${state.session?.account?.name ? `<span>${esc(state.session.account.name)}</span>` : ""}<b>${esc(label)}</b><button type="button" data-action="logout">${esc(t("logout"))}</button>`
    : `<b>${esc(state.authState === "expired" ? t("sessionExpired") : t("loggedOut"))}</b>`);
  for (const [id, mode, name] of [["tab-single", "single", "tabSingle"], ["tab-batch", "batch", "tabBatch"]]) {
    $(id).innerHTML = `${icon(mode === "single" ? "one" : "many")} ${esc(t(name))}`;
    $(id).setAttribute("aria-selected", String(state.mode === mode));
  }
  $("tabs").setAttribute("aria-label", t("modes"));
}
/** The interface-language chip: native name of the current language, its tag for fonts and screen readers, and a label in the current language. */
function renderUiLanguage() {
  const current = UI_LANGUAGES.find(language => language.code === state.ui) ?? UI_LANGUAGES[0];
  const button = $("ui-language");
  const name = button.querySelector("span");
  name.textContent = current.name;
  name.lang = current.tag;
  const label = `${t("uiLanguage")}: ${current.name}`;
  button.setAttribute("aria-label", label);
  button.title = label;
  document.documentElement.lang = current.tag;
}
function renderBanner() {
  const current = ts();
  const parts = [];
  if (state.authState === "expired") parts.push({ kind: "info", text: t("sessionExpired"), action: "connect", label: t("relogin") });
  if (state.permissionDenied) parts.push({ kind: "error", text: t("permissionDenied"), action: "connect", label: t("connectButton") });
  if (state.storageDenied) parts.push({ kind: "error", text: `${t("storageDenied")} ${t("storagePermission", { host: STORAGE_HOST_PATTERNS[0].replace(/^https:\/\//, "").replace(/\/\*$/, "") })}`, action: "grant-storage", label: t("grantStorage") });
  if (state.serviceError) parts.push({ kind: "error", text: errorText(state.serviceError, t) });
  if (state.mode === "batch" && current?.batch?.scanned && current.batch.error && !state.busy) {
    const { error } = current.batch;
    parts.push({ kind: "error", text: errorText(error, t), action: error?.kind === "pro" ? "plans" : null, label: error?.kind === "pro" ? t("viewPlans") : null });
  }
  const node = $("banner");
  if (!parts.length) { node.hidden = true; node.innerHTML = ""; return; }
  node.hidden = false;
  node.className = `banner ${parts[0].kind}`;
  node.innerHTML = parts.map(part => `<span>${esc(part.text)}</span>${part.action ? `<button type="button" data-action="${part.action}">${esc(part.label)}</button>` : ""}`).join("");
}
// ---------- dropdowns ----------
// Output type and output language follow the site's select: a paper trigger with a chevron and a
// listbox below it, styled like the site's language menu. The listbox lives in #menu-layer at the
// body level, not inside #content, so the re-renders that follow an estimate response or a choice
// cannot remove it; render() re-attaches it to the new trigger and keeps focus there.
// The interface language (field "ui") uses the same listbox from a static chip in the footer.
const optionId = index => `dropdown-option-${index}`;
const typesFor = () => (state.mode === "batch" ? ORDINARY_TYPES : SINGLE_TYPES);
const prefsValue = field => (field === "ui" ? state.ui : field === "type" ? (typesFor().includes(state.prefs.type) ? state.prefs.type : "alt") : state.prefs.language);
function dropdownOptions(field) {
  if (field === "ui") return UI_LANGUAGES.map((language, index) => ({ value: language.code, label: language.name, lang: language.tag, note: language.code === state.ui ? "" : language.tag, heading: index === 0 ? t("uiLanguage") : undefined }));
  if (field === "type") return typesFor().map(type => ({ value: type, label: typeName(type), task: TASK_TYPES.includes(type) }));
  return languages().map(language => ({ value: language.output, label: language.name, lang: LANGUAGES.find(item => item.output === language.output)?.tag, note: language.name === language.output ? "" : language.output }));
}
function fields() {
  return `<div class="fields">${dropdown("type", "start")}${dropdown("language", "end")}</div>`;
}
function dropdown(field, align) {
  const options = dropdownOptions(field);
  const current = prefsValue(field);
  const open = state.menu?.field === field;
  return `<div class="dropdown" data-align="${align}"><span class="dropdown-label" id="${field}-label">${esc(t(field === "type" ? "outputType" : "outputLanguage"))}</span>
    <button type="button" class="dropdown-trigger" role="combobox" aria-labelledby="${field}-label" aria-haspopup="listbox" aria-expanded="${open}" data-dropdown="${field}" data-value="${esc(current)}"${open ? ` aria-controls="dropdown-list" aria-activedescendant="${optionId(state.menu.active)}"` : ""}><span>${esc(options.find(option => option.value === current)?.label ?? current)}</span>${icon("chevron", "chevron")}</button></div>`;
}
function optionsHtml(options, value, active) {
  let shownTasks = false;
  return options.map((option, index) => {
    const heading = option.heading ?? (option.task && !shownTasks ? t("typeTasks") : "");
    if (option.task) shownTasks = true;
    return `${heading ? `<div class="dropdown-heading" role="presentation">${esc(heading)}</div>` : ""}<div class="dropdown-option${index === active ? " active" : ""}" id="${optionId(index)}" role="option" aria-selected="${option.value === value}" data-index="${index}" data-value="${esc(option.value)}"><span class="dropdown-option-text"${option.lang ? ` lang="${esc(option.lang)}"` : ""}><span class="dropdown-option-name">${esc(option.label)}</span>${option.note ? `<small>${esc(option.note)}</small>` : ""}</span>${option.value === value ? icon("check", "check") : ""}</div>`;
  }).join("");
}
/** Fills (and positions) the menu. The node is reused while the menu is open, so the open animation plays once and a re-render after an estimate response is invisible. */
function renderMenu() {
  const layer = $("menu-layer");
  const menu = state.menu;
  const trigger = menu && document.querySelector(`[data-dropdown="${menu.field}"]`);
  if (!menu || !trigger) { layer.replaceChildren(); return; }
  const options = dropdownOptions(menu.field);
  const value = prefsValue(menu.field);
  const align = trigger.dataset.align ?? "start";
  const minWidth = menu.field === "ui" ? MENU_UI_MIN_WIDTH : MENU_MIN_WIDTH;
  const maxHeight = menu.field === "ui" ? MENU_UI_MAX_HEIGHT : MENU_MAX_HEIGHT;
  let node = layer.firstElementChild;
  if (!node) {
    node = document.createElement("div");
    node.className = "dropdown-menu"; node.id = "dropdown-list"; node.setAttribute("role", "listbox");
    node.dataset.menu = menu.field;
    layer.replaceChildren(node);
  }
  node.dataset.align = align;
  node.setAttribute("aria-labelledby", menu.field === "ui" ? "ui-language" : `${menu.field}-label`);
  // The options are rebuilt only when something shown in them changed (value, active row, language, mode): a re-render
  // caused by an estimate response or a session refresh leaves the open listbox's content untouched.
  const signature = JSON.stringify([menu.field, value, menu.active, state.ui, state.mode, options.map(option => option.label + option.note).join("\u0001")]);
  if (node.dataset.signature !== signature) { node.innerHTML = optionsHtml(options, value, menu.active); node.dataset.signature = signature; }
  // Measure the content first so the menu flips above the trigger when it does not fit below.
  const box = trigger.getBoundingClientRect();
  const viewport = { width: innerWidth, height: innerHeight };
  Object.assign(node.style, { width: `${menuWidth({ trigger: box, viewport, minWidth })}px`, maxHeight: "none", top: "0", bottom: "auto" });
  const wanted = node.scrollHeight + 2;
  const { left, top, bottom, width, maxHeight: room, above } = placeMenu({ trigger: box, viewport, align, menuHeight: wanted, minWidth, maxHeight });
  node.dataset.above = String(above);
  Object.assign(node.style, { left: `${left}px`, top: top === null ? "auto" : `${top}px`, bottom: bottom === null ? "auto" : `${bottom}px`, width: `${width}px`, maxHeight: `${room}px` });
  trigger.setAttribute("aria-activedescendant", optionId(menu.active));
  const activeOption = node.querySelector(".active");
  if (activeOption) {
    if (activeOption.offsetTop < node.scrollTop) node.scrollTop = activeOption.offsetTop;
    else if (activeOption.offsetTop + activeOption.offsetHeight > node.scrollTop + node.clientHeight) node.scrollTop = activeOption.offsetTop + activeOption.offsetHeight - node.clientHeight;
  }
}
function openMenu(field) {
  if (state.menu?.field === field) return;
  closeMenu({ focus: false });
  const options = dropdownOptions(field);
  state.menu = { field, active: Math.max(0, options.findIndex(option => option.value === prefsValue(field))), search: "", searchAt: 0 };
  const trigger = document.querySelector(`[data-dropdown="${field}"]`);
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("aria-controls", "dropdown-list");
  trigger.focus({ preventScroll: true });
  renderMenu();
}
/** Closes the open menu unless it is the interface-language menu, which belongs to no tab, mode or view. */
function closeContentMenu(options) {
  if (state.menu?.field !== "ui") closeMenu(options);
}
function closeMenu({ focus = true } = {}) {
  const menu = state.menu;
  state.menu = null;
  $("menu-layer").replaceChildren();
  const trigger = menu && document.querySelector(`[data-dropdown="${menu.field}"]`);
  if (!trigger) return;
  trigger.setAttribute("aria-expanded", "false");
  trigger.removeAttribute("aria-controls");
  trigger.removeAttribute("aria-activedescendant");
  if (focus) trigger.focus({ preventScroll: true });
}
function setActive(index) {
  if (!state.menu) return;
  state.menu.active = index;
  renderMenu();
}
function chooseOption(field, value) {
  if (!dropdownOptions(field).some(option => option.value === value)) return;
  if (field === "ui") setUiLanguage(value);
  else {
    const current = ts();
    if (!current) return;
    state.prefs[field] = value;
    if (field === "type") current.single.key = null;
    chrome.storage.local.set({ prefs: state.prefs });
  }
  closeMenu(); // focus returns to the trigger; render() then moves it to the rebuilt trigger
  render();
}
/** Switches every string in the panel. Only the wording changes: images, results, the typed question, selections and the output language stay as they are. */
function setUiLanguage(code) {
  if (code === state.ui || !isUiLanguage(code)) return;
  state.ui = code;
  state.t = translate(code);
  // Keep the in-memory preferences in step: a later output-type or output-language change saves { ...state.prefs },
  // and a stale ui value written back there would bounce the panel to the old language through storage.onChanged.
  state.prefs = { ...state.prefs, ui: code };
  chrome.storage.local.set({ prefs: state.prefs });
}
/** After a re-render: keep an open menu attached to its rebuilt trigger, or close it when its control is gone. */
function syncMenu() {
  const menu = state.menu;
  if (!menu) return;
  const trigger = document.querySelector(`[data-dropdown="${menu.field}"]`);
  if (!trigger) { closeMenu({ focus: false }); return; }
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("aria-controls", "dropdown-list");
  renderMenu();
}
function onTriggerKey(event) {
  const trigger = event.target.closest("[data-dropdown]");
  if (!trigger) return;
  const field = trigger.dataset.dropdown;
  const open = state.menu?.field === field;
  if (event.key === "Escape") { if (open) { event.preventDefault(); event.stopPropagation(); closeMenu(); } return; }
  if (event.key === "Tab") { if (open) closeMenu({ focus: false }); return; } // focus moves on naturally
  if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) {
    event.preventDefault();
    const options = dropdownOptions(field);
    if (!options.length) return;
    if (!open) { openMenu(field); if (event.key === "ArrowUp") setActive(options.length - 1); return; }
    if (event.key === "Enter" || event.key === " ") return chooseOption(field, options[state.menu.active].value);
    const last = options.length - 1;
    setActive(event.key === "Home" ? 0 : event.key === "End" ? last : (state.menu.active + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    return;
  }
  if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
    // Type-ahead: jump to the first option whose label (or English output name) starts with the typed text.
    event.preventDefault();
    if (!open) openMenu(field);
    const now = Date.now();
    const text = (now - state.menu.searchAt < 700 ? state.menu.search : "") + event.key.toLocaleLowerCase();
    state.menu.search = text; state.menu.searchAt = now;
    const match = dropdownOptions(field).findIndex(option => option.label.toLocaleLowerCase().startsWith(text) || option.note?.toLocaleLowerCase().startsWith(text));
    if (match >= 0) setActive(match);
  }
}
function accessCard(kind, batch = false) {
  if (batch && kind === "no-access") return `<p>${esc(t("scanAccess", { menu: scanMenuTitle() }))}</p>`;
  if (kind === "restricted") return `<p>${esc(t("restrictedBody"))}`;
  if (kind === "unknown") return `<p>${esc(t("pageReadFailed"))}</p>`;
  if (kind === "file") return `<p>${esc(t("fileAccessBody"))}`;
  if (kind === "no-access" || kind === "gone" || kind === "no-tab") return `<p>${esc(t("noAccessBody", { menu: menuTitle() }))}`;
  return "";
}
function renderSingle() {
  const current = ts();
  const single = current.single;
  const { type } = state.prefs;
  const question = single.question ?? "";
  if (!single.image) {
    return { content: `<div class="card choose"><button type="button" class="finder" data-action="pick" aria-label="${esc(t("pickPage"))}" ${state.busy ? "disabled" : ""}>
          <svg viewBox="0 0 160 102" aria-hidden="true"><path d="M10 26V9h18M132 9h18v17M10 76v17h18m104 0h18V76"/><circle cx="103" cy="35" r="13" fill="var(--green)" stroke="none"/><path d="M24 77 61 34l32 37 13-15 18 21H24Z" fill="var(--deep)"/><path d="M61 34 82 77M93 71l5 6"/><path fill="var(--ink)" d="m112 64 25 12-11 2-4 11z"/></svg></button><h3>${esc(t("noImageTitle"))}</h3><p>${esc(t("noImageBody", { menu: menuTitle() }))}</p>${accessCard(single.pageError)}
        <div class="buttons"><button type="button" class="primary" data-action="pick" ${state.busy ? "disabled" : ""}>${icon("pick")} ${esc(t("pickPage"))}</button><button type="button" class="outline" data-action="file">${esc(t("localFile"))}</button></div>
        <p class="sub" style="margin-top:10px">${esc(t("pickHint"))}</p></div>`, action: "" };
  }
  const image = single.image;
  const result = current.results[resultKey(contentKeyOf(image), state.prefs.language, type, question)];
  const size = image.width && image.height ? `${image.width} × ${image.height}` : image.size ? `${Math.ceil(image.size / 1024)} KB` : "";
  let content = `<img class="preview" src="${esc(image.dataUrl ?? image.src)}" alt=""><div class="row line"><small>${esc(image.fileName)}${size ? " · " + esc(size) : ""}</small>
    <span class="row" style="gap:12px"><button type="button" class="link" data-action="pick" ${state.busy ? "disabled" : ""}>${icon("pick")} ${esc(t("pick"))}</button><button type="button" class="link" data-action="file">${esc(t("localFile"))}</button></span></div>
    ${fields()}${type === "qa" ? `<label>${esc(t("question"))}<input type="text" data-field="question" maxlength="${MAX_QUESTION_LENGTH}" value="${esc(question)}" placeholder="${esc(t("questionPlaceholder"))}"></label><p class="sub">${question.length} / ${MAX_QUESTION_LENGTH}</p>` : ""}`;
  if (single.problem) content += `<div class="banner error" style="margin:12px 0 0"><span>${esc(single.problem)}</span></div>`;
  if (single.fetchError) content += `<div class="banner error" style="margin:12px 0 0"><span>${esc(errorText(fetchError(single.fetchError), t))}</span></div>`;
  if (single.lastError) content += `<div class="banner error" style="margin:12px 0 0"><span>${esc(errorText(single.lastError, t))}</span></div>`;
  content += `<div class="box"><div class="row"><b>${esc(typeName(type))}</b><small>${result ? esc(t("chars", { n: (result.kind === "outputs" ? result.outputs[type] : result.text).length })) : ""}</small></div>`;
  if (result) {
    content += `<textarea data-field="result" aria-label="${esc(t("editLabel"))}">${esc(result.kind === "outputs" ? result.outputs[type] : result.text)}</textarea>`;
    if (result.language && result.language !== state.prefs.language && result.language !== "Original") content += `<p class="sub">${esc(result.language)}</p>`;
  } else if (ORDINARY_TYPES.includes(type)) content += `<div class="empty">${esc(t("reuseHintSingle"))}</div>`;
  else content += `<div class="empty">${esc(t("separateTask", { n: creditsPerImage() }))}</div>`;
  content += "</div>";
  let action;
  if (state.busy) action = `<button type="button" class="primary" disabled>${esc(t("generating"))}</button>`;
  else if (result) action = `<button type="button" class="primary" data-action="copy-single">${icon("copy")} ${esc(t("copying"))}</button>`;
  else action = `<button type="button" class="primary" data-action="generate-single" ${single.fetchError ? "disabled" : ""}>${esc(generateLabel(type))}<span class="price">${creditsPerImage()} ${esc(credits())}</span>${icon("arrow")}</button>`;
  return { content, action };
}
/** The Generate button names the chosen type; the three tasks read as their own actions. */
const generateLabel = type => type === "qa" ? t("submitQuestion") : type === "prompt" ? t("generatePrompt") : type === "ocr" ? t("typeOcr") : t("generate", { type: typeName(type) });
function renderBatch() {
  const current = ts();
  const batch = current.batch;
  if (!batch?.scanned) {
    // Older panels stored page access codes in the API error field.
    const kind = batch?.pageError ?? (typeof batch?.error === "string" ? batch.error : null) ?? (state.tab.restricted ? "restricted" : null);
    const title = kind === "restricted" ? t("restrictedTitle") : ["no-access", "gone", "no-tab"].includes(kind) ? t("noAccessTitle") : t("tabBatch");
    return { content: `<div class="card"><h3>${esc(title)}</h3>${state.tab.url && safeHost(state.tab.url) ? `<p>${esc(t("host", { host: safeHost(state.tab.url) }))}</p>` : ""}${accessCard(kind, true)}
        <div class="buttons"><button type="button" class="primary" data-action="scan" ${state.busy ? "disabled" : ""}>${esc(batch?.scanning ? t("scanning") : t("scan"))}</button></div></div>`, action: "" };
  }
  if (batch.view === "results" || state.busy || Object.keys(batch.rows ?? {}).length) return renderBatchResults();
  const planned = batchPlan();
  const visible = batch.groups.filter(group => !batch.onlyMissing || group.altState === "missing");
  const allVisibleSelected = visible.length > 0 && visible.every(group => batch.selected.has(group.key));
  let content = `<div class="row"><h2>${esc(t("tabBatch"))} · ${batch.groups.length}</h2><button type="button" class="link" data-action="scan" ${state.busy ? "disabled" : ""}>${esc(t("rescan"))}</button></div>
    <small>${esc(t("host", { host: batch.host ?? "" }))}</small>
    ${batch.skippedTotal ? `<p class="sub" style="margin-top:6px">${esc(t("skipped", { n: batch.skippedTotal, a: batch.skipped.notLoaded, b: batch.skipped.hidden, c: batch.skipped.zeroSize }))}</p>` : ""}`;
  if (!batch.groups.length) content += `<div class="empty">${esc(t("noImages"))}</div>`;
  else {
    content += `<div class="row list-tools"><label><input type="checkbox" data-field="onlyMissing" ${batch.onlyMissing ? "checked" : ""}> ${esc(t("onlyMissing"))}</label>
      <button type="button" class="link" data-action="select-all">${esc(allVisibleSelected ? t("unselectAll") : t("selectAll"))}</button></div>`;
    if (batch.capped) content += `<div class="banner info" style="margin:8px 0">${esc(t("tooManyAuto", { max: MAX_BATCH }))}</div>`;
    content += visible.map(group => {
      const selected = batch.selected.has(group.key);
      const badge = t(group.altState === "missing" ? "missingAlt" : group.altState === "empty" ? "emptyAlt" : "hasAlt");
      const positions = group.occurrences.length > 1 ? `<div class="group-occurrences">${group.occurrences.map(o => `${esc(o.fileName)} · ${esc(o.alt === null ? t("missingAlt") : o.alt ? o.alt.slice(0, 40) : t("emptyAlt"))}`).join("<br>")}</div>` : "";
      return `<label class="item"><input type="checkbox" data-field="selected" value="${esc(group.key)}" ${selected ? "checked" : ""} ${!selected && batch.selected.size >= MAX_BATCH ? "disabled" : ""}>
        <img src="${esc(batch.overrides?.[group.key]?.dataUrl ?? group.src)}" alt="" loading="lazy" data-action="expand" class="expandable"><div><b>${esc(group.occurrences[0].fileName)}</b><small>${group.width} × ${group.height}</small>${positions}</div>
        <span class="badge alt-${group.altState}">${esc(badge)}${group.occurrences.length > 1 ? " · " + esc(t("occurrences", { n: group.occurrences.length })) : ""}</span></label>`;
    }).join("");
    content += `<p class="sub line">${esc(t("emptyAltNote"))}</p>${fields()}${planned.reuse.length ? `<p class="sub">${esc(t("reuseNote", { n: planned.reuse.length }))}</p>` : ""}`;
    if (batch.selected.size > MAX_BATCH) content += `<div class="banner error" style="margin:8px 0">${esc(t("tooMany", { max: MAX_BATCH, n: batch.selected.size }))}</div>`;
  }
  let action = "";
  if (planned.chosen.length) {
    const est = batch.estimate;
    if (est && !est.canBatch) action = `<button type="button" class="primary" disabled>${esc(t("needPro"))}</button>`;
    else if (est && !est.sufficient) action = `<button type="button" class="primary" disabled>${esc(t("insufficient"))}</button>`;
    else if (planned.allReused) action = `<button type="button" class="primary" data-action="view-results">${esc(t("viewResults"))} ${icon("arrow")}</button>`;
    else action = `<button type="button" class="primary" data-action="run-batch" ${batch.selected.size > MAX_BATCH ? "disabled" : ""}>${esc(t(planned.need.length === 1 ? "generateOne" : "generateBatch", { n: planned.need.length }))}<span class="price">${planned.credits} ${esc(credits())}</span>${icon("arrow")}</button>`;
  }
  return { content, action };
}
function renderBatchResults() {
  const current = ts();
  const batch = current.batch;
  const rows = Object.values(batch.rows ?? {});
  const count = status => rows.filter(row => row.status === status).length;
  const counts = { done: count("done"), failed: count("failed"), blocked: count("blocked"), cancelled: count("cancelled") };
  let content = "";
  if (batch.running) {
    const finished = counts.done + counts.failed + counts.blocked;
    const running = batch.groups.find(group => batch.rows[group.key]?.status === "running");
    content += `<h2>${esc(t("running", { done: finished, total: batch.runTotal ?? rows.length }))}</h2><progress value="${finished}" max="${batch.runTotal ?? rows.length}"></progress><p class="sub">${esc(running?.occurrences[0].fileName ?? "")}</p>`;
  } else {
    content += `<div class="row"><h2>${esc(t("done", { n: counts.done }))}</h2><button type="button" class="link" data-action="back">${esc(t("back"))}</button></div>`;
    if (batch.stopped && counts.cancelled) content += `<p class="sub">${esc(t("stopped", { done: counts.done, n: counts.cancelled }))} <button type="button" class="link" data-action="continue-batch">${esc(t("continueRun", { n: counts.cancelled }))}</button></p>`;
    if (counts.failed + counts.blocked > 0 && counts.done > 0) content += `<div class="banner info" style="margin:8px 0">${esc(t("partial", { done: counts.done, failed: counts.failed + counts.blocked }))}</div>`;
    content += `<p class="sub">${esc(t("csvNote", { lang: state.prefs.language }))}</p>${fields()}`;
  }
  const shown = batch.groups.filter(group => batch.rows[group.key] && (batch.running || batch.rows[group.key].status !== "pending" || batch.runKeys?.includes(group.key)));
  content += shown.map(group => {
    const row = batch.rows[group.key] ?? {};
    const text = rowText(group);
    let body;
    if (row.status === "done" && text) body = `<p>${esc(text)}</p><div class="tools"><button type="button" class="link" data-action="copy-row" data-key="${esc(group.key)}">${esc(t("copyRow"))}</button></div>`;
    else if (row.status === "running") body = `<p class="status">${esc(t("processing"))}</p>`;
    else if (row.status === "blocked") body = `<p class="status blocked">${esc(t("blocked"))} · ${esc(t("blockedRow"))}</p>`;
    else if (row.status === "failed") {
      const retryLabel = ["ambiguous", "in-progress"].includes(row.error?.kind) ? t("retrySame") : t("retry");
      body = `<p class="status failed">${esc(t("failed"))} · ${esc(errorText(row.error, t))}</p><div class="tools"><button type="button" class="link" data-action="retry-row" data-key="${esc(group.key)}">${esc(retryLabel)}</button>${row.error?.fetch ? `<button type="button" class="link" data-action="row-file" data-key="${esc(group.key)}">${esc(t("chooseFile"))}</button>` : ""}</div>`;
    } else if (row.status === "cancelled") body = `<p class="status">${esc(t("cancelled"))}</p>`;
    else body = `<p class="status">${esc(t("pending"))}</p>`;
    return `<div class="result"><img src="${esc(batch.overrides?.[group.key]?.dataUrl ?? group.src)}" alt="" loading="lazy"><div><b>${esc(group.occurrences[0].fileName)}</b>${body}</div></div>`;
  }).join("");
  let action = "";
  if (batch.running) action = `<button type="button" class="outline" data-action="stop" ${batch.stopped ? "disabled" : ""}>${esc(batch.stopped ? t("waitingStop") : t("stop"))}</button>`;
  else if (counts.done) action = `<button type="button" class="outline" data-action="copy-all">${esc(t("copyAll"))}</button><button type="button" class="primary" data-action="csv">${esc(t("exportCsv"))}</button>`;
  return { content, action };
}
function safeHost(url) { try { return new URL(url).host; } catch { return ""; } }
function renderConnect() {
  return `<div class="card connect"><img class="cover" src="assets/landscape.jpg" alt=""><h3>${esc(t("connectTitle"))}</h3><p>${esc(t("connectBody"))}</p>
    <div class="buttons"><button type="button" class="primary" data-action="connect" ${state.connecting ? "disabled" : ""}>${esc(state.connecting ? t("connecting") : t("connectButton"))} ${icon("arrow")}</button></div>
    <details style="margin-top:12px"><summary class="link">${esc(t("pasteCode"))}</summary><p class="sub">${esc(t("pasteCodeHint"))}</p>
    <input type="text" id="paste-input" placeholder="${esc(t("pastePlaceholder"))}" autocomplete="off" spellcheck="false"><div class="buttons"><button type="button" class="outline" data-action="exchange">${esc(t("exchange"))}</button></div></details></div>`;
}
/** The focused control inside #content/#action, by stable identity, so a re-render can give focus back to its rebuilt twin. */
function focusIdentity(node) {
  if (!node || node === document.body || !$("content").contains(node) && !$("action").contains(node)) return null;
  if (node.dataset.dropdown) return { dropdown: node.dataset.dropdown };
  if (node.dataset.field) return { field: node.dataset.field, value: node.value };
  if (node.dataset.action) return { action: node.dataset.action, key: node.dataset.key ?? "", twin: [...document.querySelectorAll(`[data-action="${node.dataset.action}"]`)].indexOf(node) };
  return null;
}
function refocus(identity) {
  if (!identity) return;
  const selector = identity.dropdown ? `[data-dropdown="${identity.dropdown}"]` : identity.field ? `[data-field="${identity.field}"]` : `[data-action="${identity.action}"]${identity.key ? `[data-key="${CSS.escape(identity.key)}"]` : ""}`;
  const candidates = [...document.querySelectorAll(selector)];
  const node = identity.field ? candidates.find(candidate => candidate.value === identity.value) : identity.dropdown ? candidates[0] : candidates[identity.twin] ?? candidates[0];
  node?.focus({ preventScroll: true });
}
function render() {
  if (state.tabId) tabState(); // a "tab cleared" notice can arrive before the state is re-created
  const focused = focusIdentity(document.activeElement);
  document.body.classList.toggle("disconnected", state.authState === "out");
  renderHeader();
  renderUiLanguage();
  renderBanner();
  $("hint").textContent = t("privacy");
  if (state.authState === "unknown") { closeContentMenu({ focus: false }); $("content").innerHTML = `<p class="sub">…</p>`; $("action").innerHTML = ""; return; }
  if (state.authState === "out") { closeContentMenu({ focus: false }); $("content").innerHTML = renderConnect(); $("action").innerHTML = ""; return; }
  const view = state.mode === "single" ? renderSingle() : renderBatch();
  $("content").innerHTML = view.content;
  $("action").innerHTML = view.action;
  refocus(focused);
  syncMenu(); // an open dropdown survives the rebuild: its listbox was never inside #content
  refreshEstimate();
}

// ---------- actions ----------
async function connect() {
  state.connecting = true; state.permissionDenied = false; render();
  try {
    if (!(await requestHostPermission())) { state.permissionDenied = true; toast(t("permissionDenied")); return; }
    const pendingAuth = { state: Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join(""), at: Date.now() };
    await chrome.storage.session.set({ pendingAuth });
    await chrome.tabs.create({ url: authorizeUrl(pendingAuth.state) });
  } finally { state.connecting = false; render(); }
}
/** Estimates answer for one account's balance and plan; a different account (sign-in or sign-out) must ask again. */
function clearEstimates() {
  state.estimateSeq++; state.estimateRequest = null; state.estimateScheduled = null; clearTimeout(state.estimateTimer); state.estimateTimer = null;
  for (const current of state.tabs.values()) if (current.batch?.estimate) current.batch.estimate = null;
}
async function acceptTokens(data) {
  const session = { account: data.account ?? null, usage: data.usage ?? null, limits: data.limits ?? null, languages: data.languages ?? null, generationAvailable: data.generationAvailable ?? true };
  state.session = { ...session, ...(await fetchSession().catch(() => null)) };
  state.authState = "in"; state.serviceError = null;
  clearEstimates();
  await chrome.storage.session.remove(["pendingAuth", "pendingCode"]);
  toast(t("connected"));
  render();
}
async function exchangePasted() {
  const code = $("paste-input")?.value.trim();
  if (!code) return;
  try { await acceptTokens(await exchangeCode(code)); }
  catch (error) { toast(errorText(error, t)); }
}
async function pickFile() {
  const input = $("file-input");
  input.value = "";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) { state.pickingFor = null; return; } // Cancelling the picker: no selection, no request.
    if (!isSupportedType(file.type)) { toast(t("imageType")); state.pickingFor = null; return; }
    if (file.size > MAX_IMAGE_BYTES) { toast(t("imageTooLarge")); state.pickingFor = null; return; }
    const image = fileToImage(file);
    const current = ts();
    if (state.pickingFor && current?.batch) {
      const key = state.pickingFor;
      current.batch.overrides ??= {};
      current.batch.overrides[key] = image;
      current.batch.keys = { ...current.batch.keys, [key]: crypto.randomUUID() };
      current.batch.rows[key] = { status: "pending" };
      current.batch.view = "results";
      state.pickingFor = null;
      void persist(); render();
    } else { state.mode = "single"; void selectImage(image); }
  };
  input.click();
}
async function handleAction(action, target) {
  const current = ts();
  switch (action) {
    case "mode-single": closeContentMenu({ focus: false }); state.mode = "single"; render(); break;
    case "mode-batch": closeContentMenu({ focus: false }); state.mode = "batch"; if (!current?.batch && !state.busy) await scanPage({ auto: true }); else render(); break;
    case "connect": await connect(); break;
    case "exchange": await exchangePasted(); break;
    case "logout": try { await revoke(); } catch { /* already invalid */ } clearEstimates(); state.authState = "out"; state.session = null; render(); break;
    case "plans": await chrome.tabs.create({ url: `${CONFIG.SITE_ORIGIN}/pricing` }); break;
    case "grant-storage": await ensureStoragePermission(); break;
    case "pick":
      try { await runInTab({ func: startPicker, args: [t("pickTip")] }); toast(t("pickHint")); }
      catch (error) { if (current) { current.single.pageError = error.kind; render(); } }
      break;
    case "file": state.pickingFor = target.dataset.key ?? null; await pickFile(); break;
    case "generate-single": await generateSingle(); break;
    case "copy-single": {
      const { type } = state.prefs;
      const result = current.results[resultKey(contentKeyOf(current.single.image), state.prefs.language, type, current.single.question ?? "")];
      if (result) await copyText(result.kind === "outputs" ? result.outputs[type] : result.text);
      break;
    }
    case "scan": await scanPage(); break;
    case "select-all": {
      const batch = current.batch;
      const visible = batch.groups.filter(group => !batch.onlyMissing || group.altState === "missing");
      const all = visible.every(group => batch.selected.has(group.key));
      for (const group of visible) { if (all) batch.selected.delete(group.key); else if (batch.selected.size < MAX_BATCH) batch.selected.add(group.key); }
      await persist(); render();
      break;
    }
    case "view-results": current.batch.view = "results"; render(); break;
    case "back": Object.assign(current.batch, { view: "select", rows: {}, summary: null, stopped: false, error: null }); await persist(); render(); break;
    case "run-batch": await runBatch(); break;
    case "continue-batch": await runBatch({ onlyFailed: true }); break;
    case "stop": current.batch.stopped = true; render(); break;
    case "retry-row": await retryRow(target.dataset.key); break;
    case "row-file": state.pickingFor = target.dataset.key; await pickFile(); break;
    case "copy-row": { const group = current.batch.groups.find(g => g.key === target.dataset.key); if (group) await copyText(rowText(group)); break; }
    case "copy-all": { const texts = current.batch.groups.filter(g => current.batch.rows[g.key]?.status === "done").map(rowText).filter(Boolean); if (texts.length) await copyText(texts.join("\n\n")); break; }
    case "csv": { const rows = csvRows(); if (rows.length) downloadCsv(buildCsv(rows)); else toast(t("nothingSelected")); break; }
    case "expand": target.classList.toggle("expanded"); break;
  }
}
// Each container is listed once and none contains another, so one click reaches exactly one listener (the footer
// bar holds only the interface-language chip; #action inside the footer has its own listener).
for (const id of ["content", "action", "banner", "account", "footer-bar"]) $(id).addEventListener("click", event => {
  const trigger = event.target.closest("[data-dropdown]");
  if (trigger) {
    // Keyboard activation is handled on keydown; the click the browser synthesizes for Enter/Space is cancelled there and on keyup.
    event.preventDefault();
    if (state.menu?.field === trigger.dataset.dropdown) closeMenu(); else openMenu(trigger.dataset.dropdown);
    return;
  }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  event.preventDefault();
  void handleAction(target.dataset.action, target);
});
$("menu-layer").addEventListener("pointerdown", event => { if (event.target.closest("[role=option]")) event.preventDefault(); }); // choosing must not move focus off the trigger
$("menu-layer").addEventListener("pointermove", event => {
  const option = event.target.closest("[role=option]");
  if (option && state.menu && state.menu.active !== Number(option.dataset.index)) setActive(Number(option.dataset.index));
});
$("menu-layer").addEventListener("click", event => {
  const option = event.target.closest("[role=option]");
  if (option && state.menu) { event.preventDefault(); chooseOption(state.menu.field, option.dataset.value); }
});
document.addEventListener("pointerdown", event => {
  if (state.menu && !event.target.closest?.("[data-dropdown]") && !event.target.closest?.("#menu-layer")) closeMenu({ focus: false });
});
document.addEventListener("keydown", onTriggerKey);
document.addEventListener("keyup", event => { if (event.key === " " && event.target.closest?.("[data-dropdown]")) event.preventDefault(); }); // Space activates a button on keyup
// The menu is positioned against its trigger, which moves when the panel scrolls or resizes.
document.addEventListener("scroll", () => { if (state.menu) renderMenu(); }, true);
window.addEventListener("resize", () => { if (state.menu) renderMenu(); });
$("tab-single").addEventListener("click", () => handleAction("mode-single"));
$("tab-batch").addEventListener("click", () => handleAction("mode-batch"));
document.addEventListener("change", event => {
  const field = event.target.dataset?.field;
  const current = ts();
  if (!field || !current) return;
  if (field === "question") { current.single.question = event.target.value; render(); }
  else if (field === "onlyMissing") { current.batch.onlyMissing = event.target.checked; render(); }
  else if (field === "selected") {
    if (event.target.checked) { if (current.batch.selected.size < MAX_BATCH) current.batch.selected.add(event.target.value); }
    else current.batch.selected.delete(event.target.value);
    void persist(); render();
  }
});
document.addEventListener("input", event => {
  const current = ts();
  if (!current || event.target.dataset?.field !== "result") return;
  const { type } = state.prefs;
  const result = current.results[resultKey(contentKeyOf(current.single.image), state.prefs.language, type, current.single.question ?? "")];
  if (!result) return;
  if (result.kind === "outputs") result.outputs[type] = event.target.value; else result.text = event.target.value;
  const counter = event.target.closest(".box")?.querySelector(".row small");
  if (counter) counter.textContent = t("chars", { n: event.target.value.length });
  void persist();
});
function toast(message) {
  const node = $("toast");
  node.textContent = message; node.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => node.classList.remove("show"), 2000);
}

// ---------- lifecycle ----------
async function processSelection(tabId) {
  if (tabId !== state.tabId) return;
  const key = `selection:${tabId}`;
  const selection = (await chrome.storage.session.get(key))[key];
  if (!selection) return;
  await chrome.storage.session.remove(key);
  if (selection.kind === "scan") { state.mode = "batch"; await scanPage({ auto: true }); return; }
  if (selection.kind === "picked" && !selection.result?.ok) return; // Esc, timeout or restart: nothing is selected or sent.
  closeContentMenu({ focus: false }); // a new image is shown
  state.mode = "single";
  const current = tabState();
  try {
    const collected = await runInTab({ func: collectRawImages });
    const { images } = classifyImages(collected.raw);
    current.pageUrl = collected.url;
    const source = selection.kind === "picked" ? selection.result.src : selection.srcUrl;
    const match = matchBySrc(images, source);
    const alt = selection.kind === "picked" ? selection.result.alt : match?.alt ?? null;
    const image = { ...(match ?? { key: source, src: source, width: selection.result?.width ?? 0, height: selection.result?.height ?? 0 }), alt: alt ?? match?.alt ?? null, from: selection.kind };
    image.fileName = fileNameFor(image.src);
    await selectImage(image);
  } catch (error) {
    const single = ts()?.single;
    if (single) { single.pageError = error.kind; render(); }
  }
}
async function init() {
  const stored = await chrome.storage.local.get(["prefs"]);
  if (stored.prefs) state.prefs = { ...state.prefs, ...stored.prefs };
  // A saved choice wins (legacy "zh" / "en" values included); anything unusable falls back to the browser's language.
  state.ui = normalizeUiLanguage(stored.prefs?.ui) ?? detectUiLanguage(browserLanguage());
  state.t = translate(state.ui);
  await refreshSession();
  await switchTab(await currentTab());
  await processSelection(state.tabId);
  const pending = (await chrome.storage.session.get("pendingCode")).pendingCode;
  if (pending && state.authState !== "in" && Date.now() - pending.at < 4 * 60_000) {
    try { await acceptTokens(await exchangeCode(pending.code)); } catch { await chrome.storage.session.remove("pendingCode"); render(); }
  }
}
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  if (isExtensionPage(location.href) && new URLSearchParams(location.search).get("tabId")) return; // test harness: tab is fixed
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab) {
    await switchTab(tab);
    await processSelection(tab.id);
  }
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tabId !== state.tabId) return;
  if (changeInfo.status === "loading" || changeInfo.url) { resetTab(tabId); void switchTab(tab); }
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "session" && changes[`selection:${state.tabId}`]) void processSelection(state.tabId);
  if (area === "local" && changes.auth) void refreshSession().then(render);
  // Another panel window switched the interface language: follow it.
  if (area === "local" && changes.prefs) {
    const ui = normalizeUiLanguage(changes.prefs.newValue?.ui);
    if (ui && ui !== state.ui) { state.ui = ui; state.t = translate(ui); state.prefs = { ...state.prefs, ui }; render(); }
  }
});
chrome.runtime.onMessage.addListener(message => {
  if (message?.type === "dti:toolbar" && message.tabId === state.tabId && !state.busy) {
    const current = ts();
    if (state.mode === "batch" && current?.batch?.pageError === "no-access") {
      void scanPage({ auto: true });
    } else if (state.mode === "single" && current?.single.pageError === "no-access") {
      current.single.pageError = null;
      render();
    }
  }
  if (message?.type === "dti:selection" && message.tabId === state.tabId) void processSelection(state.tabId);
  if (message?.type === "dti:tab-cleared" && message.tabId === state.tabId) { resetTab(state.tabId); tabState(); render(); }
});
void init();

// Test hook: the harness drives the panel through the same functions the UI uses.
globalThis.__dti = { state, scanPage, runBatch, generateSingle, retryRow, csvRows, render, processSelection, switchTab, refreshSession, refreshEstimate, openMenu, closeMenu, chooseOption, setUiLanguage, rowText };

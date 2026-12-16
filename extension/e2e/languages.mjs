// Interface languages (1.0.6) in a real Chromium build with the real extension. Two phases:
//   A. first-use detection: one fresh profile per browser UI language, no website needed, plus one touch run;
//   B. against the local website with offline provider stubs: the selector, all eleven languages, persistence and
//      legacy preferences, state kept across a switch, error states, stability during async re-renders, geometry.
// No real credits are spent: generation uses the offline stubs, nothing leaves the machine.
//   cd <repo> && node extension/e2e/languages.mjs      # writes evidence to $TMPDIR/dti-evidence/languages-<time>/
// ONLY=L1,L2 limits phase B to those scenarios (phase A runs unless SKIP_DETECTION=1). EVIDENCE_DIR, PW_PATH and
// CHROME_PATH as in run.mjs.
import { spawn, execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { tmpdir } from "node:os";
import { startGallery } from "./gallery.mjs";
import { startMockR2 } from "./mock-r2.mjs";
import { mintSessionCookie } from "./session.mjs";
import { MESSAGES, UI_LANGUAGES } from "../lib/i18n.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EXT_ID = "hdihappfehblojnnenpbeieniclbkjag";
const ORIGIN = "http://localhost:3000";
const GALLERY = "http://127.0.0.1:8787";
const EVIDENCE = process.env.EVIDENCE_DIR ?? path.join(tmpdir(), "dti-evidence", `languages-${new Date().toISOString().replace(/[:.]/g, "-")}`);
const MODE_FILE = process.env.DTI_STUB_MODE_FILE ?? "/tmp/dti-e2e-mode.json";
const ONLY = new Set((process.env.ONLY ?? "").split(",").map(s => s.trim()).filter(Boolean));
const { chromium } = await import(process.env.PW_PATH ?? "/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs");
const CHROME_PATH = process.env.CHROME_PATH ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Global watchdog: whatever is awaited, the run ends with a report instead of hanging.
const watchdog = setTimeout(() => { console.error("WATCHDOG: the run exceeded 25 minutes; aborting"); results.push({ id: "watchdog", title: "Run exceeded 25 minutes", ok: false, detail: "" }); process.exit(2); }, 25 * 60_000);
const CODES = UI_LANGUAGES.map(language => language.code);
// Message keys are camelCase; no natural word in the eleven languages is, so a visible key means an untranslated string.
const CAMEL_CASE = /\b[a-z]+[A-Z][A-Za-z]*\b/g;
const leakedKeys = text => [...new Set((text.match(CAMEL_CASE) ?? []).filter(word => !/^(describethisimage|chrome|webp|gif|csv|Pro|UTC)$/i.test(word)))];
const NATIVE = Object.fromEntries(UI_LANGUAGES.map(language => [language.code, language.name]));
const TAG = Object.fromEntries(UI_LANGUAGES.map(language => [language.code, language.tag]));

const results = [];
const record = (id, title, ok, detail = "") => { results.push({ id, title, ok, detail }); console.log(`${ok ? "✔" : "✖"} ${id} ${title}${detail ? ` — ${detail}` : ""}`); };
const assert = (condition, message) => { if (!condition) throw new Error(message); };

async function loadEnv(file) {
  const env = {};
  for (const line of (await readFile(file, "utf8")).split("\n")) {
    const match = /^\s*([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line);
    if (!match) continue;
    let [, key, value] = match;
    value = value.trim();
    if (/^["'].*["']$/.test(value)) value = value.slice(1, -1);
    env[key] = value;
  }
  return env;
}
const launch = (profile, { lang, locale, touch = false, width = 380, height = 720 } = {}, extraArgs = []) => chromium.launchPersistentContext(profile, {
  executablePath: CHROME_PATH, headless: false, viewport: { width, height }, locale: locale ?? lang, hasTouch: touch,
  args: [`--disable-extensions-except=${ROOT}extension/.local`, `--load-extension=${ROOT}extension/.local`, "--no-first-run", "--no-default-browser-check", `--lang=${lang}`, ...extraArgs],
});
// Everything the panel exposes about its interface language.
const panelLanguage = page => page.evaluate(() => {
  const chip = document.getElementById("ui-language");
  return { ui: __dti.state.ui, lang: document.documentElement.lang, chip: chip.querySelector("span").textContent, chipLang: chip.querySelector("span").getAttribute("lang"),
    aria: chip.getAttribute("aria-label"), title: chip.title, heading: document.querySelector(".card h3")?.textContent ?? "", tabs: document.getElementById("tabs").getAttribute("aria-label") };
});

await mkdir(EVIDENCE, { recursive: true });
execFileSync(process.execPath, [path.join(ROOT, "extension/scripts/build-local.mjs"), "--site", ORIGIN, "--test-origins", `${GALLERY}/*`, "--grant-storage"], { cwd: ROOT, stdio: "inherit" });

// ------------------------------------------------------------------ phase A: detection
if (process.env.SKIP_DETECTION !== "1") {
  const cases = [["zh-CN", "zh"], ["zh-Hans", "zh"], ["zh-TW", "zh-tw"], ["zh-HK", "zh-tw"], ["pt-BR", "pt"], ["pt-PT", "pt"], ["en-US", "en"], ["en-GB", "en"], ["es-MX", "es"], ["fr-CA", "fr"], ["de-DE", "de"], ["ja", "ja"], ["ko-KR", "ko"], ["it-IT", "it"], ["ru-RU", "ru"], ["sv-SE", "en"]];
  const detected = [];
  for (const [lang, expected] of cases) {
    let browser;
    try {
      browser = await launch(path.join(EVIDENCE, "detection", lang, "profile"), { lang });
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=1`);
      await page.waitForSelector('[data-action="connect"]', { timeout: 20000 });
      const info = await panelLanguage(page);
      assert(info.ui === expected, `browser ${lang}: panel in "${info.ui}", expected "${expected}"`);
      assert(info.lang === TAG[expected] && info.chip === NATIVE[expected] && info.chipLang === TAG[expected], `browser ${lang}: ${JSON.stringify(info)}`);
      assert(info.heading === MESSAGES[expected].connectTitle && info.aria === `${MESSAGES[expected].uiLanguage}: ${NATIVE[expected]}`, `browser ${lang}: strings ${JSON.stringify(info)}`);
      assert(!(await page.evaluate(() => chrome.storage.local.get("prefs"))).prefs, "a detection is not stored as a choice");
      assert(errors.length === 0, `page errors ${JSON.stringify(errors)}`);
      if (["zh-TW", "pt-BR", "sv-SE", "ru-RU"].includes(lang)) await page.screenshot({ path: path.join(EVIDENCE, `detection-${lang}.png`) });
      detected.push({ browser: lang, panel: info.ui, lang: info.lang, chip: info.chip });
    } catch (error) { record("A-det", `First use with the browser in ${lang}: panel in ${expected}`, false, error.message.split("\n")[0]); }
    finally { await browser?.close().catch(() => {}); }
  }
  if (!results.some(r => r.id === "A-det")) record("A-det", `First use follows the browser UI language in ${cases.length} fresh profiles (zh-CN/zh-Hans→zh, zh-TW/zh-HK→zh-tw, pt-BR/pt-PT→pt, exact or primary match, otherwise English)`, true, detected.map(d => `${d.browser}→${d.panel}`).join(" "));
  await writeFile(path.join(EVIDENCE, "detection.json"), JSON.stringify(detected, null, 2));

  // Touch: a tap opens the chip's listbox, a tap on an option chooses it.
  {
    let browser;
    try {
      browser = await launch(path.join(EVIDENCE, "touch", "profile"), { lang: "zh-CN", touch: true });
      const page = await browser.newPage();
      await page.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=1`);
      await page.waitForSelector('[data-action="connect"]', { timeout: 20000 });
      await page.locator("#ui-language").tap();
      await page.waitForSelector("#dropdown-list", { timeout: 5000 });
      const box = await page.locator("#dropdown-list").boundingBox();
      assert(box && box.height > 100, `listbox opened by tap: ${JSON.stringify(box)}`);
      await page.screenshot({ path: path.join(EVIDENCE, "touch-zh-open.png") });
      await page.locator('#dropdown-list [role="option"][data-value="ko"]').tap();
      await page.waitForSelector("#dropdown-list", { state: "detached", timeout: 5000 });
      const info = await panelLanguage(page);
      assert(info.ui === "ko" && info.lang === "ko" && info.chip === "한국어", `tap chose Korean: ${JSON.stringify(info)}`);
      record("A-touch", "Touch: tapping the chip opens the listbox and tapping an option switches the interface language", true);
    } catch (error) { record("A-touch", "Touch: tapping the chip opens the listbox and tapping an option switches the interface language", false, error.message.split("\n")[0]); }
    finally { await browser?.close().catch(() => {}); }
  }
}

// ------------------------------------------------------------------ phase B: the panel at work
const env = await loadEnv(path.join(ROOT, ".env.local"));
assert(/127\.0\.0\.1|localhost/.test(env.DATABASE_URL ?? ""), "refusing to run against a non-local database");
const suffix = Date.now().toString(36);
const users = { pro: `google:e2e-pro-${suffix}` };
const estimates = []; // every /api/extension/estimate request the panel makes, in order
const generations = []; // every /api/extension/upload and /describe request with its response status, in order
const pending = new Map();
const isGeneration = url => /\/api\/extension\/(upload|describe)$/.test(url);
const children = [];
let browser, panel, gallery, authorizePage, galleryTabId, r2, estimateDelay = () => 0;
const serverLog = [];

function start(command, args, extraEnv) {
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env, ...extraEnv }, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { serverLog.push(...chunk.toString().split("\n")); if (serverLog.length > 2000) serverLog.splice(0, serverLog.length - 2000); });
  children.push(child);
  return child;
}
const galleryServers = await startGallery();
let keepAlive;
try {
  await writeFile(MODE_FILE, JSON.stringify({}));
  start(process.execPath, ["--import", "./extension/e2e/providers-stub.mjs", "node_modules/next/dist/bin/next", "dev", "-p", "3000"],
    { CHROME_EXTENSION_IDS: EXT_ID, NEXT_PUBLIC_APP_URL: ORIGIN, AUTH_URL: ORIGIN, DTI_STUB_MODE_FILE: MODE_FILE });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`${ORIGIN}/api/auth/config`)).ok) break; } catch { /* starting */ } await sleep(1000); if (i === 119) throw new Error("next dev did not start"); }
  execFileSync(process.execPath, ["--env-file=.env.local", "--import", "tsx", "extension/e2e/setup-db.mts", suffix], { cwd: ROOT, stdio: "pipe" });

  // The signed-in scenarios generate once: like run.mjs, the signed upload URL is mapped to the local R2 mock.
  const r2 = await startMockR2();
  browser = await launch(path.join(EVIDENCE, "profile"), { lang: "zh-CN", width: 1280, height: 900 }, [
    `--host-resolver-rules=MAP ${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com 127.0.0.1:${r2.httpsPort}`, "--ignore-certificate-errors"]);
  const sw = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 20000 });
  assert(sw.url() === `chrome-extension://${EXT_ID}/background.js`, `service worker ${sw.url()}`);
  keepAlive = setInterval(() => { liveSw().then(worker => worker.evaluate(() => 1)).catch(() => {}); }, 8000);
  browser.on("request", request => {
    if (request.url().endsWith("/api/extension/estimate")) estimates.push({ at: Date.now(), body: request.postDataJSON() ?? null });
    if (isGeneration(request.url())) { const entry = { at: Date.now(), kind: request.url().split("/").pop(), body: request.postDataJSON() ?? null, status: null }; generations.push(entry); pending.set(request, entry); }
  });
  browser.on("response", response => { const entry = pending.get(response.request()); if (entry) { entry.status = response.status(); entry.inProgressAt = response.fromServiceWorker(); } });
  browser.on("requestfailed", request => { const entry = pending.get(request); if (entry) entry.status = `failed: ${request.failure()?.errorText}`; });

  gallery = await browser.newPage();
  await gallery.goto(`${GALLERY}/?tab=gallery`);
  await gallery.waitForLoadState("networkidle");
  galleryTabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: "http://127.0.0.1:8787/*" }))[0]?.id);
  assert(Number.isInteger(galleryTabId), "gallery tab id");
  panel = await browser.newPage();
  panel.setDefaultTimeout(20_000);
  panel.on("pageerror", error => record("panel-error", "Uncaught error in the side panel", false, error.message));
  await panel.route(url => url.pathname.endsWith("/api/extension/estimate"), async route => { await sleep(estimateDelay()); await route.continue(); });
  await panel.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=${galleryTabId}`);
  await panel.waitForSelector('[data-action="connect"]', { timeout: 20000 });

  const shot = name => panel.screenshot({ path: path.join(EVIDENCE, `${name}.png`), fullPage: true }).catch(() => {});
  const snap = async name => { await sleep(250); await shot(name); };
  const text = () => panel.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const bodyHas = (pattern, timeout = 15000) => panel.waitForFunction(source => new RegExp(source).test(document.body.innerText), pattern.source ?? pattern, { timeout });
  const setSession = async user => { await browser.clearCookies({ domain: "localhost" }); await browser.addCookies([await mintSessionCookie(env.AUTH_SECRET, user, { name: "E2E Pro" })]); };
  const scenario = async (id, title, run, timeoutMs = 240_000) => {
    if (ONLY.size && !ONLY.has(id)) return;
    let timer;
    try { await Promise.race([run(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`scenario exceeded ${timeoutMs / 1000} s`)), timeoutMs); })]); record(id, title, true); }
    catch (error) {
      const dump = await panel.evaluate(() => JSON.stringify({ ui: __dti.state.ui, lang: document.documentElement.lang, busy: __dti.state.busy, mode: __dti.state.mode, menu: __dti.state.menu ?? null, auth: __dti.state.authState, listbox: Boolean(document.getElementById("dropdown-list")), focus: document.activeElement?.id || document.activeElement?.tagName, text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) })).catch(() => "n/a");
      record(id, title, false, `${error.message.split("\n")[0]} · ${dump}`);
      await shot(`FAIL-${id}`);
    } finally { clearTimeout(timer); }
  };
  const connect = async () => {
    const opened = browser.waitForEvent("page");
    await Promise.race([panel.click('[data-action="connect"]'), sleep(5000).then(() => "click pending")]);
    authorizePage = await opened;
    await authorizePage.waitForURL(/\/extension\/authorize\?client=/, { timeout: 20000 });
    await authorizePage.waitForSelector("text=Authorize extension", { timeout: 30000 });
    // The text exists in the server-rendered HTML before React attaches the click handler; a click that lands
    // earlier is lost (no POST /api/extension/grants) and the panel stays signed out. Wait for the page's scripts.
    await authorizePage.waitForLoadState("networkidle");
    await authorizePage.click("text=Authorize extension");
    await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
    await panel.waitForFunction(() => /\d/.test(document.getElementById("account").innerText), null, { timeout: 20000 });
  };
  // Selector helpers, through the same DOM and functions the UI uses.
  const menu = () => panel.evaluate(() => {
    const node = document.getElementById("dropdown-list");
    const rect = node?.getBoundingClientRect();
    return { listbox: Boolean(node), field: node?.dataset.menu ?? null, above: node?.dataset.above ?? null, expanded: [...document.querySelectorAll('[data-dropdown][aria-expanded="true"]')].map(n => n.dataset.dropdown),
      focus: document.activeElement?.id || document.activeElement?.dataset?.dropdown || document.activeElement?.tagName, activeId: document.activeElement?.getAttribute?.("aria-activedescendant") ?? null,
      rect: rect ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height } : null, scrollable: node ? node.scrollHeight > node.clientHeight + 1 : null,
      heading: node?.querySelector(".dropdown-heading")?.textContent ?? null, labelledby: node?.getAttribute("aria-labelledby") ?? null, minWidth: node ? getComputedStyle(node).minWidth : null,
      options: [...document.querySelectorAll('#dropdown-list [role="option"]')].map(n => ({ value: n.dataset.value, text: n.textContent.replace(/\s+/g, " ").trim(), name: n.querySelector(".dropdown-option-name")?.textContent ?? "", note: n.querySelector(".dropdown-option-text small")?.textContent ?? "", lang: n.querySelector(".dropdown-option-text")?.getAttribute("lang"), selected: n.getAttribute("aria-selected"), active: n.classList.contains("active"), wrapped: n.querySelector(".dropdown-option-name").getBoundingClientRect().height > 24 })) };
  });
  const openUi = async () => { await panel.click("#ui-language"); await panel.waitForSelector("#dropdown-list", { timeout: 3000 }); await sleep(200); };
  const closeUi = async () => { await panel.keyboard.press("Escape"); await panel.waitForSelector("#dropdown-list", { state: "detached", timeout: 3000 }); };
  const chooseUi = async code => { await openUi(); await panel.click(`#dropdown-list [role="option"][data-value="${code}"]`); await panel.waitForSelector("#dropdown-list", { state: "detached", timeout: 3000 }); };
  const storedPrefs = () => liveSw().then(worker => worker.evaluate(() => chrome.storage.local.get("prefs").then(data => data.prefs)));
  const setStoredPrefs = prefs => liveSw().then(worker => worker.evaluate(value => chrome.storage.local.set({ prefs: value }), prefs));
  const triggerValue = field => panel.getAttribute(`[data-dropdown="${field}"]`, "data-value");
  const triggerText = field => panel.textContent(`[data-dropdown="${field}"] > span`);
  const checked = () => panel.$$eval('input[data-field="selected"]:checked', nodes => nodes.map(n => n.value));
  // Horizontal overflow and truncated text in the controls a user reads (the account name may legitimately ellipsize).
  const layout = () => panel.evaluate(() => {
    const selectors = ["#tab-single", "#tab-batch", ".primary", ".outline", ".dropdown-trigger > span", "#ui-language > span", ".list-tools label", ".account b", ".finder", ".card .buttons button", "#banner button", ".result .tools button"];
    const truncated = [];
    for (const selector of selectors) for (const node of document.querySelectorAll(selector)) {
      if (!node.offsetParent) continue;
      const box = node.getBoundingClientRect();
      const inner = selector.endsWith("> span") ? node : node;
      if (inner.scrollWidth > inner.clientWidth + 1 || box.right > innerWidth + 0.5 || box.left < -0.5) truncated.push(`${selector}:"${node.textContent.trim().slice(0, 40)}" ${inner.scrollWidth}>${inner.clientWidth}`);
    }
    const root = document.documentElement;
    const overflowing = [...document.querySelectorAll("body *")].filter(node => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.right > innerWidth + 0.5 || box.left < -0.5) && !node.closest("#menu-layer") && !node.closest("#toast"); }).map(node => `${node.tagName.toLowerCase()}.${[...node.classList].join(".")}:"${node.textContent.trim().slice(0, 30)}"`).slice(0, 5);
    return { viewport: innerWidth, documentOverflow: root.scrollWidth > innerWidth, contentOverflow: document.getElementById("content").scrollWidth > document.getElementById("content").clientWidth + 1, truncated, overflowing };
  });
  const expectLayout = async label => {
    const l = await layout();
    assert(!l.documentOverflow && !l.contentOverflow && l.truncated.length === 0 && l.overflowing.length === 0, `${label}: ${JSON.stringify(l)}`);
    return l;
  };
  const expectLanguage = async (code, label) => {
    const info = await panelLanguage(panel);
    assert(info.ui === code && info.lang === TAG[code], `${label}: panel ${info.ui}, lang ${info.lang}`);
    assert(info.chip === NATIVE[code] && info.chipLang === TAG[code] && info.aria === `${MESSAGES[code].uiLanguage}: ${NATIVE[code]}` && info.title === info.aria, `${label}: chip ${JSON.stringify(info)}`);
    assert(info.tabs === MESSAGES[code].modes, `${label}: tablist label ${info.tabs}`);
    assert(await panel.textContent("#hint") === MESSAGES[code].privacy, `${label}: privacy hint`);
    assert(leakedKeys(await text()).length === 0, `${label}: message keys shown as text: ${leakedKeys(await text()).join(", ")}`);
    assert((await panel.textContent("#tab-single")).trim() === MESSAGES[code].tabSingle && (await panel.textContent("#tab-batch")).trim() === MESSAGES[code].tabBatch, `${label}: tab labels`);
    return info;
  };
  const liveSw = async () => browser.serviceWorkers().find(worker => worker.url().startsWith(`chrome-extension://${EXT_ID}/`)) ?? browser.waitForEvent("serviceworker", { timeout: 20000 });

  await setSession(users.pro);
  await scenario("L1", "Saved interface language survives reload and tab switches; legacy zh / en values stay valid; unusable values fall back to the browser language", async () => {
    await connect();
    for (const [stored, expected] of [["zh", "zh"], ["en", "en"], ["zh-TW", "zh-tw"], ["pt-BR", "pt"], ["xx-yy", "zh"], [null, "zh"], [undefined, "zh"], ["de", "de"]]) {
      await setStoredPrefs({ type: "alt", language: "English", ...(stored === undefined ? {} : { ui: stored }) });
      await panel.reload();
      await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
      const info = await expectLanguage(expected, `stored ${JSON.stringify(stored)}`);
      assert(await panel.evaluate(() => __dti.state.prefs.type === "alt" && __dti.state.prefs.language === "English"), "output preferences kept");
      if (stored === "de") await snap("L1-legacy-de");
      if (stored === "xx-yy") assert((await storedPrefs())?.ui === "xx-yy", "an unusable stored value is left alone until the user chooses");
      void info;
    }
    // A choice made in the panel is stored and survives a reload, a tab switch and a reopened panel.
    await chooseUi("fr");
    assert((await storedPrefs())?.ui === "fr", `stored ${JSON.stringify(await storedPrefs())}`);
    await panel.reload();
    await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
    await expectLanguage("fr", "after reload");
    const other = await browser.newPage();
    await other.goto(`${GALLERY}/other.html?tab=other`); await other.waitForLoadState("networkidle");
    const otherId = await liveSw().then(worker => worker.evaluate(async pattern => (await chrome.tabs.query({ url: pattern }))[0]?.id, "http://127.0.0.1:8787/other.html*"));
    await panel.evaluate(tab => __dti.switchTab(tab), { id: otherId, url: `${GALLERY}/other.html?tab=other`, title: "other" });
    await sleep(200);
    await expectLanguage("fr", "after a tab switch");
    await panel.evaluate(tab => __dti.switchTab(tab), { id: galleryTabId, url: `${GALLERY}/?tab=gallery`, title: "gallery" });
    await other.close();
    await chooseUi("zh");
  });

  await scenario("L2", "Selector: 11 native names with a heading, current one marked; keyboard (Enter, arrows, Home/End, Enter, Esc, Tab, type-ahead), mouse and outside click; focus stays on the chip", async () => {
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    await panel.focus("#ui-language");
    await panel.keyboard.press("Enter");
    await panel.waitForSelector("#dropdown-list");
    await sleep(250);
    let m = await menu();
    assert(m.listbox && m.field === "ui" && m.expanded.join() === "ui" && m.focus === "ui-language" && m.labelledby === "ui-language", `open: ${JSON.stringify(m)}`);
    assert(m.options.map(o => o.value).join() === CODES.join() && m.options.map(o => o.name).join("|") === UI_LANGUAGES.map(l => l.name).join("|"), `options: ${JSON.stringify(m.options)}`);
    assert(m.options.every(o => o.lang === TAG[o.value]) && m.heading === "界面语言", `tags and heading: ${JSON.stringify(m)}`);
    assert(m.options.find(o => o.selected === "true")?.value === "zh" && m.options.find(o => o.active)?.value === "zh", `current language marked: ${JSON.stringify(m.options)}`);
    assert(m.options.find(o => o.value === "en").note === "en" && m.options.find(o => o.value === "zh-tw").note === "zh-Hant" && m.options.find(o => o.value === "zh").note === "", `notes show the tag on every other option: ${JSON.stringify(m.options.slice(0, 3))}`);
    await panel.keyboard.press("ArrowDown");
    assert((await menu()).options.find(o => o.active)?.value === "zh-tw", "ArrowDown moves");
    await panel.keyboard.press("End");
    m = await menu();
    assert(m.options.find(o => o.active)?.value === "ru" && m.focus === "ui-language" && m.activeId === "dropdown-option-10", `End → last: ${JSON.stringify(m)}`);
    await panel.keyboard.press("Home");
    assert((await menu()).options.find(o => o.active)?.value === "en", "Home → first");
    await panel.keyboard.press("ArrowUp");
    assert((await menu()).options.find(o => o.active)?.value === "ru", "ArrowUp wraps to the last");
    await panel.keyboard.press("ArrowDown");
    await panel.keyboard.press("ArrowDown");
    await panel.keyboard.press("ArrowDown");
    assert((await menu()).options.find(o => o.active)?.value === "zh-tw", "the active option after Home, ArrowUp and three ArrowDown is 繁體中文");
    await panel.keyboard.press("Enter");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    await expectLanguage("zh-tw", "Enter chooses the active option");
    assert((await menu()).focus === "ui-language" && (await menu()).expanded.length === 0, "focus returns to the chip");
    await panel.keyboard.press("ArrowDown");
    await panel.waitForSelector("#dropdown-list");
    assert((await menu()).options.find(o => o.active)?.value === "zh-tw", "ArrowDown on the closed chip opens it on the current language");
    await panel.keyboard.press("Escape");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    await expectLanguage("zh-tw", "Escape closes without changing");
    assert((await menu()).focus === "ui-language", "Escape keeps focus on the chip");
    await panel.keyboard.press(" ");
    await panel.waitForSelector("#dropdown-list");
    await sleep(250);
    assert((await menu()).listbox, "Space opens; the keyup click did not close it");
    await panel.keyboard.press("Tab");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    assert((await menu()).focus !== "ui-language" && (await menu()).expanded.length === 0, `Tab closes and moves focus on: ${JSON.stringify(await menu())}`);
    await panel.focus("#ui-language");
    await panel.keyboard.press("f");
    await panel.waitForSelector("#dropdown-list");
    assert((await menu()).options.find(o => o.active)?.value === "fr", `type-ahead "f" → Français: ${JSON.stringify((await menu()).options)}`);
    await panel.keyboard.press("Escape");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    // Mouse: the chip toggles; an outside click closes; an option chooses.
    await openUi();
    await panel.click("#ui-language");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    await openUi();
    await panel.click("#hint");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    await openUi();
    await panel.click('#dropdown-list [role="option"][data-value="de"]');
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    await expectLanguage("de", "mouse choice");
    await chooseUi("zh");
  });

  await scenario("L3", "Signed out: switch through all 11 languages on the connect screen; every visible string follows; screenshots with the selector expanded; no overflow at 380 px and 320 px", async () => {
    await panel.click('[data-action="logout"]');
    await panel.waitForSelector('[data-action="connect"]');
    for (const width of [380, 320]) {
      await panel.setViewportSize({ width, height: 720 });
      for (const code of CODES) {
        await chooseUi(code);
        await expectLanguage(code, `connect ${code} ${width}`);
        const m = MESSAGES[code];
        assert(await panel.textContent(".card h3") === m.connectTitle && await panel.textContent(".card p") === m.connectBody, `${code}: connect card`);
        assert((await panel.textContent('[data-action="connect"]')).includes(m.connectButton) && await panel.textContent("summary") === m.pasteCode, `${code}: buttons`);
        assert(await panel.textContent("#account") === m.loggedOut, `${code}: account chip "${await panel.textContent("#account")}"`);
        await expectLayout(`connect ${code} ${width}`);
        await openUi();
        await expectLayout(`connect ${code} ${width} menu open`);
        await snap(`connect-${width}-${code}-menu`);
        await closeUi();
        assert((await menu()).focus === "ui-language", `${code}: focus back on the chip after Esc`);
      }
    }
    await chooseUi("zh");
    await panel.setViewportSize({ width: 1280, height: 900 });
  });

  await scenario("L4", "Signed in: single image with a generated result, a typed question and a scanned page keep their state across all 11 languages; the output language and the estimate are untouched; no overflow at 380 px and 320 px", async () => {
    await connect();
    await panel.click("#tab-single");
    await liveSw().then(worker => worker.evaluate(async ([tabId, srcUrl]) => {
      await chrome.storage.session.set({ [`selection:${tabId}`]: { kind: "image", srcUrl, at: Date.now() } });
      await chrome.runtime.sendMessage({ type: "dti:selection", tabId });
    }, [galleryTabId, `${GALLERY}/images/landscape.jpg`]));
    await bodyHas(/landscape\.jpg · 1600 × 1068/);
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="French"]');
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="qa"]');
    await panel.waitForSelector('input[data-field="question"]');
    await panel.fill('input[data-field="question"]', "What is in the foreground?");
    await panel.locator('input[data-field="question"]').blur();
    await panel.evaluate(() => { window.__generateClicks = 0; document.addEventListener("click", event => { if (event.target.closest('[data-action="generate-single"]')) window.__generateClicks++; }, true); });
    const generated = generations.length;
    await panel.click('[data-action="generate-single"]');
    await panel.waitForSelector('textarea[data-field="result"]', { timeout: 60000 });
    await sleep(1500); // a duplicate request would show up here
    const sent = generations.slice(generated);
    assert(sent.map(g => `${g.kind}:${g.status}`).join() === "upload:200,describe:200", `one upload and one describe per click, both answered 200: ${JSON.stringify(sent.map(g => ({ kind: g.kind, status: g.status, key: g.body?.idempotencyKey, task: g.body?.task })))}`);
    assert(await panel.evaluate(() => window.__generateClicks) === 1, "one click on Generate");
    assert(await panel.$("#content .banner.error") === null, `no error banner after a successful generation: ${await panel.textContent("#content .banner.error").catch(() => "")}`);
    const result = await panel.inputValue('textarea[data-field="result"]');
    assert(/^Answer \([0-9a-f]{8}\): What is in the foreground\?$/.test(result), `Q&A result "${result}"`);
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    const boxes = await panel.$$eval('input[data-field="selected"]', nodes => nodes.map(n => n.value));
    await panel.uncheck(`input[data-field="selected"][value=${JSON.stringify(boxes[1])}]`);
    await sleep(1500);
    const settled = estimates.length;
    const selection = await checked();
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    for (const width of [380, 320]) {
      await panel.setViewportSize({ width, height: 720 });
      for (const code of CODES) {
        await chooseUi(code);
        await expectLanguage(code, `single ${code} ${width}`);
        const m = MESSAGES[code];
        assert((await panel.textContent("#account")).includes(m.proCredits.replace("{n}", "50")), `${code}: credits "${await panel.textContent("#account")}"`);
        assert(await panel.textContent('[data-action="logout"]') === m.logout, `${code}: logout label "${await panel.textContent('[data-action="logout"]')}"`);
        assert(await triggerValue("language") === "French", `${code}: output language value "${await triggerValue("language")}"`);
        assert(await triggerText("language") === "Français", `${code}: output language shows its native name "${await triggerText("language")}"`);
        assert(await panel.inputValue('input[data-field="question"]') === "What is in the foreground?" && await panel.inputValue('textarea[data-field="result"]') === result, `${code}: question and result kept`);
        assert(await panel.getAttribute('[data-dropdown="type"]', "data-value") === "qa", `${code}: type kept`);
        assert(await panel.textContent(".box b") === m.typeQa && await panel.textContent('[data-action="copy-single"]').then(t => t.includes(m.copying)), `${code}: labels`);
        assert((await panel.textContent(".box .row small")) === m.chars.replace("{n}", String(result.length)), `${code}: character counter "${await panel.textContent(".box .row small")}"`);
        assert(leakedKeys(await text()).length === 0, `${code}: message keys shown as text: ${leakedKeys(await text()).join(", ")}`);
        await expectLayout(`single ${code} ${width}`);
        await openUi();
        await snap(`single-${width}-${code}-menu`);
        await closeUi();
        await panel.click("#tab-batch");
        await bodyHas(new RegExp(`${m.tabBatch}\\s*·\\s*4`)); // the heading may wrap in a long language
        assert((await checked()).join() === selection.join() && await triggerText("language") === "Français", `${code}: batch selection and output language kept`);
        assert((await text()).includes(m.onlyMissing) && (await text()).includes(m.emptyAltNote) && (await text()).includes(m.rescan), `${code}: batch labels`);
        assert(leakedKeys(await text()).length === 0, `${code}: message keys shown as text (batch): ${leakedKeys(await text()).join(", ")}`);
        await expectLayout(`batch ${code} ${width}`);
        await panel.$('[data-dropdown="type"]').then(node => node.scrollIntoViewIfNeeded());
        await openUi();
        await snap(`batch-${width}-${code}-menu`);
        await closeUi();
        await panel.click("#tab-single");
        await bodyHas(/landscape\.jpg/);
      }
    }
    assert(estimates.length === settled, `switching the interface language asked for ${estimates.length - settled} estimate(s)`);
    await chooseUi("zh");
    await panel.setViewportSize({ width: 1280, height: 900 });
  });

  await scenario("L5", "Error states are worded in the active language and re-worded when it changes: permission, upload, balance, network, blocked, a failed generation; no Pro gate or plans prompt in any language; an unknown server message passes through", async () => {
    await chooseUi("zh");
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    const setState = (patch) => panel.evaluate(value => { Object.assign(__dti.state, value); __dti.render(); }, patch);
    await setState({ storageDenied: true, permissionDenied: true });
    for (const code of CODES) {
      await chooseUi(code);
      const m = MESSAGES[code];
      const banner = await panel.textContent("#banner");
      assert(banner.includes(m.storageDenied) && banner.includes(m.storagePermission.replace("{host}", "a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com")) && banner.includes(m.permissionDenied), `${code}: banner "${banner}"`);
      assert(await panel.textContent('[data-action="grant-storage"]') === m.grantStorage, `${code}: grant button`);
      if (code === "ru") await snap("errors-ru-permissions");
    }
    await setState({ storageDenied: false, permissionDenied: false });
    // Rows and errors stored as kind/code: a failed row (network), a blocked row, an insufficient balance (the only batch gate since 1.0.7).
    await panel.evaluate(() => {
      const batch = __dti.state.tabs.get(__dti.state.tabId).batch;
      const [a, b, c] = batch.groups.map(group => group.key);
      batch.view = "results"; batch.rows = { [a]: { status: "failed", error: { kind: "ambiguous", code: "NETWORK", message: "Network request failed." } }, [b]: { status: "blocked", error: { kind: "blocked", code: "CONTENT_BLOCKED", message: "Choose another image." } }, [c]: { status: "cancelled" } };
      batch.error = { kind: "balance", code: "QUOTA_EXCEEDED", message: "You have insufficient credits for this request." };
      __dti.render();
    });
    for (const code of CODES) {
      await chooseUi(code);
      const m = MESSAGES[code];
      const body = await text();
      assert(body.includes(`${m.failed} · ${m.networkError}`) && body.includes(`${m.blocked} · ${m.blockedRow}`) && body.includes(m.cancelled), `${code}: rows "${body.slice(0, 200)}"`);
      const banner = await panel.textContent("#banner");
      assert(banner.includes(m.insufficient) && !/\bPro\b/.test(banner), `${code}: balance banner "${banner}"`);
      assert(!Object.hasOwn(m, "needPro") && !Object.hasOwn(m, "viewPlans"), `${code}: no Pro-gate strings in the table`);
      assert((await panel.$$('#banner [data-action="plans"]')).length === 0, `${code}: no plans or upgrade prompt`);
      assert((await panel.$$eval(".result [data-action='retry-row']", nodes => nodes.map(n => n.textContent))).every(t => t === m.retrySame), `${code}: retry label`);
      if (["de", "ja"].includes(code)) await snap(`errors-${code}-rows`);
    }
    await panel.evaluate(() => { const batch = __dti.state.tabs.get(__dti.state.tabId).batch; batch.rows = {}; batch.view = "select"; batch.error = null; __dti.render(); });
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    await panel.evaluate(() => { __dti.state.tabs.get(__dti.state.tabId).single.lastError = { kind: "balance", code: "QUOTA_EXCEEDED", message: "Insufficient credits" }; __dti.render(); });
    for (const code of ["en", "zh-tw", "ko"]) {
      await chooseUi(code);
      assert((await panel.textContent("#content .banner.error")).trim() === MESSAGES[code].insufficient, `${code}: ${await panel.textContent("#content .banner.error")}`);
    }
    await panel.evaluate(() => { __dti.state.tabs.get(__dti.state.tabId).single.lastError = { kind: "failed", code: "SOMETHING_NEW", message: "Server message as sent." }; __dti.render(); });
    assert((await panel.textContent("#content .banner.error")).trim() === "Server message as sent.", "an unknown server message is shown as sent");
    await panel.evaluate(() => { __dti.state.tabs.get(__dti.state.tabId).single.lastError = null; __dti.render(); });
    // A real failure: the provider stub fails and the server answers 5xx after refunding. The row is worded in the
    // chosen language and the retry is explicit.
    await panel.click("#tab-batch");
    await panel.waitForSelector('[data-action="scan"]');
    await bodyHas(/·\s*4/);
    await writeFile(MODE_FILE, JSON.stringify({ gemini: "fail" }));
    await chooseUi("ja");
    const before = await panel.textContent("#account");
    await panel.click('[data-action="run-batch"]');
    await bodyHas(new RegExp(`${MESSAGES.ja.failed} · ${MESSAGES.ja.serviceUnavailable}`), 60000);
    assert((await panel.textContent("#account")) === before, `refunded: "${before}" → "${await panel.textContent("#account")}"`);
    const retries = await panel.$$eval(".result [data-action='retry-row']", nodes => nodes.map(n => n.textContent.trim()));
    assert(retries.length >= 1 && retries.every(label => label === MESSAGES.ja.retry), `retry label in Japanese: ${JSON.stringify(retries)}`);
    assert(leakedKeys(await text()).length === 0, `message keys shown as text: ${leakedKeys(await text()).join(", ")}`);
    await snap("errors-ja-generation-failed");
    await writeFile(MODE_FILE, JSON.stringify({}));
    await panel.evaluate(() => { const batch = __dti.state.tabs.get(__dti.state.tabId).batch; batch.rows = {}; batch.view = "select"; batch.error = null; batch.runKeys = []; __dti.render(); });
    await chooseUi("zh");
  });

  await scenario("L6", "The selector's listbox does not flicker or lose focus while an estimate response, a session refresh and a tab switch re-render the panel", async () => {
    estimateDelay = () => 1500;
    const start = estimates.length;
    await panel.evaluate(() => { __dti.state.tabs.get(__dti.state.tabId).batch.estimate = null; __dti.render(); });
    await panel.focus("#ui-language");
    await panel.keyboard.press("Enter");
    await panel.waitForSelector("#dropdown-list");
    await sleep(300); // the reveal animation is over
    const before = await panel.evaluate(() => {
      const node = document.getElementById("dropdown-list");
      node.dataset.marker = "kept";
      window.__layerMutations = 0;
      new MutationObserver(records => { window.__layerMutations += records.length; }).observe(document.getElementById("menu-layer"), { childList: true });
      new MutationObserver(records => { window.__layerMutations += records.length; }).observe(node, { childList: true });
      return { animations: node.getAnimations().length, opacity: getComputedStyle(node).opacity, rect: node.getBoundingClientRect().toJSON() };
    });
    while (estimates.length === start) await sleep(25);
    assert(await panel.evaluate(() => document.getElementById("dropdown-list")?.dataset.marker === "kept"), "the listbox node is the same while the estimate is pending");
    await sleep(1800);
    let m = await menu();
    assert(m.listbox && m.field === "ui" && m.focus === "ui-language" && m.options.length === 11, `after the estimate response: ${JSON.stringify(m)}`);
    const after = await panel.evaluate(() => ({ mutations: window.__layerMutations, marker: document.getElementById("dropdown-list")?.dataset.marker, running: document.getElementById("dropdown-list").getAnimations().filter(a => a.playState === "running").length }));
    assert(after.marker === "kept" && after.mutations === 0, `the listbox was rebuilt: ${JSON.stringify(after)}`);
    assert(after.running === 0, `no animation restarted: ${after.running}`);
    assert(Math.abs(m.rect.top - before.rect.top) < 1 && Math.abs(m.rect.bottom - before.rect.bottom) < 1, `the menu did not move: ${before.rect.top} → ${m.rect.top}`);
    // A session refresh re-renders everything above the footer; the menu and its focus stay.
    await panel.evaluate(() => __dti.refreshSession().then(() => __dti.render()));
    m = await menu();
    assert(m.listbox && m.focus === "ui-language" && (await panel.evaluate(() => window.__layerMutations)) === 0, `after a session refresh: ${JSON.stringify(m)}`);
    await snap("L6-menu-open-after-estimate");
    await panel.keyboard.press("Escape");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    estimateDelay = () => 0;
  });

  await scenario("L7", "Geometry: the menu opens upward from the footer chip, shows all 11 names without scrolling at 720 px, stays inside the viewport, scrolls when capped, and looks different from the output selectors", async () => {
    await panel.setViewportSize({ width: 380, height: 720 });
    await openUi();
    let m = await menu();
    assert(m.above === "true" && m.rect.bottom <= 720 && m.rect.top >= 0 && m.rect.left >= 0 && m.rect.right <= 380, `380×720: ${JSON.stringify(m.rect)} above=${m.above}`);
    assert(m.scrollable === false && m.options.every(o => !o.wrapped), `all eleven names visible without scrolling or wrapping: ${JSON.stringify(m)}`);
    const chip = await panel.$eval("#ui-language", node => ({ bg: getComputedStyle(node).backgroundColor, open: node.getAttribute("aria-expanded"), globe: Boolean(node.querySelector("svg")), chevron: Boolean(node.querySelector(".chevron")), radius: getComputedStyle(node).borderRadius, height: node.getBoundingClientRect().height, width: node.getBoundingClientRect().width }));
    const trigger = await panel.$eval('[data-dropdown="language"]', node => ({ bg: getComputedStyle(node).backgroundColor, chevron: Boolean(node.querySelector(".chevron")), width: node.getBoundingClientRect().width, labelled: node.getAttribute("aria-labelledby") }));
    assert(chip.open === "true" && chip.globe && !chip.chevron && trigger.chevron && chip.bg !== trigger.bg && chip.width < trigger.width / 1.5 && chip.height >= 32, `chip differs from the output trigger: ${JSON.stringify({ chip, trigger })}`);
    await closeUi();
    await panel.setViewportSize({ width: 320, height: 240 });
    await openUi();
    m = await menu();
    assert(m.above === "true" && m.rect.top >= 0 && m.rect.bottom <= 240 && m.rect.right <= 320 && m.scrollable === true, `320×240: ${JSON.stringify(m.rect)} above=${m.above} scrollable=${m.scrollable}`);
    await panel.keyboard.press("End");
    const visible = await panel.evaluate(() => { const node = document.getElementById("dropdown-list"); const active = node.querySelector(".active"); const n = node.getBoundingClientRect(), a = active.getBoundingClientRect(); return { inView: a.top >= n.top - 1 && a.bottom <= n.bottom + 1, scrollTop: node.scrollTop }; });
    assert(visible.inView && visible.scrollTop > 0, `End scrolls the last option into view: ${JSON.stringify(visible)}`);
    await snap("L7-320x240-open");
    await closeUi();
    await panel.setViewportSize({ width: 1280, height: 900 });
  });

  await scenario("L8", "The image picker's overlay hint follows the chosen interface language (not the browser's)", async () => {
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    for (const code of ["zh", "ja", "pt"]) {
      await chooseUi(code);
      await panel.click('[data-action="pick"]');
      await gallery.waitForSelector('[data-dti-picker="tip"]', { state: "attached", timeout: 10000 });
      const tip = await gallery.textContent('[data-dti-picker="tip"]');
      assert(tip === MESSAGES[code].pickTip, `${code}: tip "${tip}"`);
      if (code === "ja") await gallery.screenshot({ path: path.join(EVIDENCE, "picker-tip-ja.png") });
      await gallery.keyboard.press("Escape");
      await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "detached", timeout: 5000 });
    }
    await chooseUi("zh");
  });
  const template = (text, values) => new RegExp("^" + text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{(\w+)\\\}/g, (_, name) => values[name] ?? "\\d+") + "$");
  const toastIs = label => panel.waitForFunction(text => document.getElementById("toast").textContent === text && document.getElementById("toast").classList.contains("show"), label, { timeout: 8000 });
  await scenario("L9", "Generation states and toasts stay in the chosen language: the button while generating, the batch progress header and row statuses, the completion labels, the scan and copy toasts", async () => {
    await writeFile(MODE_FILE, JSON.stringify({ geminiDelayMs: 1500, seeapiDelayMs: 500 }));
    await chooseUi("de");
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    // A new ordinary type needs a fresh generation (the Q&A answer in French is not reused).
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="detailed"]');
    await panel.click('[data-action="generate-single"]');
    await panel.waitForFunction(label => document.querySelector("#action .primary")?.textContent.trim().startsWith(label), MESSAGES.de.generating, { timeout: 15000 });
    await sleep(600);
    assert((await panel.textContent("#action")).trim().startsWith(MESSAGES.de.generating), `while generating: "${await panel.textContent("#action")}"`);
    await snap("L9-single-generating-de");
    await panel.waitForSelector('textarea[data-field="result"]', { timeout: 60000 });
    assert((await panel.textContent('[data-action="copy-single"]')).includes(MESSAGES.de.copying), "after success: Copy result in German");
    await panel.click('[data-action="copy-single"]');
    await toastIs(MESSAGES.de.copied);
    // A double-click (two clicks inside the await window before the permission and sign-in checks resolve) starts
    // exactly one generation: the lock is taken synchronously.
    await writeFile(MODE_FILE, JSON.stringify({ geminiDelayMs: 2500, seeapiDelayMs: 500 }));
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="Spanish"]');
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="social"]');
    await panel.evaluate(() => { window.__generateClicks = 0; document.addEventListener("click", event => { if (event.target.closest('[data-action="generate-single"]')) window.__generateClicks++; }, true); });
    const dblStart = generations.length;
    await panel.dblclick('[data-action="generate-single"]', { delay: 40 });
    await panel.waitForSelector('textarea[data-field="result"]', { timeout: 60000 });
    await sleep(1200);
    const dbl = generations.slice(dblStart).map(g => `${g.kind}:${g.status}`);
    assert(dbl.join() === "upload:200,describe:200" && await panel.evaluate(() => window.__generateClicks) >= 1, `double-click → one upload, one describe: ${JSON.stringify(dbl)}`);
    assert(await panel.$("#content .banner.error") === null, "no error banner after the double-click");
    await writeFile(MODE_FILE, JSON.stringify({ geminiDelayMs: 1500, seeapiDelayMs: 500 }));
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="French"]');
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="detailed"]');
    assert(leakedKeys(await text()).length === 0, `message keys shown as text: ${leakedKeys(await text()).join(", ")}`);
    // Batch in Korean with an output language that has no results yet, so both rows are generated: the progress
    // header counts done / total, one row is processing while the other is pending, then the completion labels.
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="German"]');
    await chooseUi("ko");
    await panel.click("#tab-batch");
    await bodyHas(new RegExp(`${MESSAGES.ko.tabBatch} · 4`));
    await panel.click('[data-action="scan"]');
    await toastIs(MESSAGES.ko.scanned.replace("{n}", "4"));
    await panel.click('[data-action="run-batch"]');
    await panel.waitForFunction(pattern => new RegExp(pattern).test(document.querySelector("#content h2")?.textContent.trim() ?? ""), template(MESSAGES.ko.running, {}).source, { timeout: 15000 });
    await bodyHas(new RegExp(MESSAGES.ko.processing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), 15000); // the first row turns to processing once the estimate has answered
    assert((await text()).includes(MESSAGES.ko.processing) && (await text()).includes(MESSAGES.ko.pending), `one row processing and one pending in Korean: ${(await text()).slice(0, 300)}`);
    await snap("L9-batch-running-ko");
    await panel.waitForFunction(pattern => new RegExp(pattern).test(document.querySelector("#content h2")?.textContent.trim() ?? ""), template(MESSAGES.ko.done, {}).source, { timeout: 90000 });
    assert((await panel.textContent('[data-action="csv"]')).includes(MESSAGES.ko.exportCsv) && (await panel.textContent('[data-action="copy-all"]')).includes(MESSAGES.ko.copyAll), "completion labels in Korean");
    assert(leakedKeys(await text()).length === 0, `message keys shown as text: ${leakedKeys(await text()).join(", ")}`);
    await writeFile(MODE_FILE, JSON.stringify({}));
    await panel.evaluate(() => { const batch = __dti.state.tabs.get(__dti.state.tabId).batch; batch.rows = {}; batch.view = "select"; batch.runKeys = []; batch.error = null; __dti.render(); });
    await chooseUi("zh");
  });

  await scenario("L10", "Explicitly choosing English while the browser is in Chinese stays English: re-renders, a session refresh, tab switches, a reopened panel, a later output-type/language change and an unrelated preference change never fall back to the browser language", async () => {
    assert((await liveSw().then(worker => worker.evaluate(() => chrome.i18n.getUILanguage()))) === "zh-CN", "the browser UI language is Chinese");
    await chooseUi("en");
    await panel.evaluate(() => { __dti.render(); return __dti.refreshSession().then(() => __dti.render()); });
    await expectLanguage("en", "after re-renders and a session refresh");
    const other = await browser.newPage();
    await other.goto(`${GALLERY}/other.html?tab=other`); await other.waitForLoadState("networkidle");
    const otherId = await liveSw().then(worker => worker.evaluate(async pattern => (await chrome.tabs.query({ url: pattern }))[0]?.id, "http://127.0.0.1:8787/other.html*"));
    await panel.evaluate(tab => __dti.switchTab(tab), { id: otherId, url: `${GALLERY}/other.html?tab=other`, title: "other" });
    await expectLanguage("en", "on another tab");
    await panel.evaluate(tab => __dti.switchTab(tab), { id: galleryTabId, url: `${GALLERY}/?tab=gallery`, title: "gallery" });
    await other.close();
    await panel.reload();
    await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
    await expectLanguage("en", "after the panel was reopened");
    assert((await storedPrefs())?.ui === "en", "the manual choice is what is stored");
    // Changing the output type or language afterwards saves the preferences again: that write carries the current
    // interface language, so the panel must not bounce back to the browser language (or to an earlier choice).
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="German"]');
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="short"]');
    await sleep(500);
    await expectLanguage("en", "after changing the output language and type");
    assert((await storedPrefs())?.ui === "en" && (await storedPrefs())?.language === "German" && (await storedPrefs())?.type === "short", `stored ${JSON.stringify(await storedPrefs())}`);
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="English"]');
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="qa"]');
    await setStoredPrefs({ type: "short", language: "English" }); // another window saving the output preferences without an interface language
    await sleep(400);
    await expectLanguage("en", "after an unrelated preference change");
    await chooseUi("zh");
  });
  await scenario("L11", "Open menus in every language at 320 px and 380 px: type names and output-language names wrap instead of being clipped, keep their height and stay inside the panel", async () => {
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    for (const width of [380, 320]) {
      await panel.setViewportSize({ width, height: 720 });
      for (const code of CODES) {
        await chooseUi(code);
        for (const field of ["type", "language"]) {
          await panel.click(`[data-dropdown="${field}"]`);
          await panel.waitForSelector("#dropdown-list");
          await sleep(250);
          const items = await panel.$$eval("#dropdown-list .dropdown-option", nodes => nodes.map(n => {
            const text = n.querySelector(".dropdown-option-text"); const box = n.getBoundingClientRect();
            return { text: text.textContent, clipped: text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 1, lines: Math.round(text.getBoundingClientRect().height / 21), left: box.left, right: box.right, height: box.height };
          }));
          const bad = items.filter(i => i.clipped || i.lines > 2 || i.right > width + 0.5 || i.left < -0.5 || i.height < 38);
          assert(bad.length === 0, `${code} ${field} ${width}px: ${JSON.stringify(bad)}`);
          await panel.keyboard.press("Escape");
          await panel.waitForSelector("#dropdown-list", { state: "detached" });
        }
        if (code === "de" || code === "ru") await snap(`menus-${width}-${code}`);
      }
    }
    await panel.setViewportSize({ width: 1280, height: 900 });
    await chooseUi("zh");
  });
  await writeFile(path.join(EVIDENCE, "estimate-log.json"), JSON.stringify({ requests: estimates }, null, 2));
  await writeFile(path.join(EVIDENCE, "generations.json"), JSON.stringify(generations, null, 2));
} finally {
  clearTimeout(watchdog);
  clearInterval(keepAlive);
  await browser?.close().catch(() => {});
  for (const child of children) { child.kill("SIGTERM"); setTimeout(() => { if (child.exitCode === null) child.kill("SIGKILL"); }, 2000).unref(); }
  await galleryServers.close().catch(() => {});
  await r2?.close().catch(() => {});
  await writeFile(path.join(EVIDENCE, "server.log"), serverLog.join("\n"));
  await writeFile(path.join(EVIDENCE, "report.json"), JSON.stringify({ extensionId: EXT_ID, users, mode: "STUBBED", results, estimates }, null, 2));
  const passed = results.filter(r => r.ok).length;
  console.log(`\n${passed}/${results.length} scenarios passed · evidence in ${EVIDENCE}`);
  // Leave now: the dev server's pipes can keep the event loop alive after the children are gone.
  process.exit(passed === results.length ? 0 : 1);
}

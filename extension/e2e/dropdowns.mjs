// Dropdown (output type / output language) and estimate checks in a real Chromium build against
// the local website with offline provider stubs. No generation runs here: no credits are spent and
// nothing leaves the machine.
//   cd <repo> && node extension/e2e/dropdowns.mjs        # writes evidence to $TMPDIR/dti-evidence/dropdowns-<time>/
// ONLY=D1,D2 limits the run to those scenarios. EVIDENCE_DIR, PW_PATH and CHROME_PATH as in run.mjs.
import { spawn, execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { tmpdir } from "node:os";
import { startGallery } from "./gallery.mjs";
import { mintSessionCookie } from "./session.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EXT_ID = "hdihappfehblojnnenpbeieniclbkjag";
const ORIGIN = "http://localhost:3000";
const GALLERY = "http://127.0.0.1:8787";
const EVIDENCE = process.env.EVIDENCE_DIR ?? path.join(tmpdir(), "dti-evidence", `dropdowns-${new Date().toISOString().replace(/[:.]/g, "-")}`);
const MODE_FILE = process.env.DTI_STUB_MODE_FILE ?? "/tmp/dti-e2e-mode.json";
const ONLY = new Set((process.env.ONLY ?? "").split(",").map(s => s.trim()).filter(Boolean));
const { chromium } = await import(process.env.PW_PATH ?? "/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs");
const CHROME_PATH = process.env.CHROME_PATH ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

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

await mkdir(EVIDENCE, { recursive: true });
const env = await loadEnv(path.join(ROOT, ".env.local"));
assert(/127\.0\.0\.1|localhost/.test(env.DATABASE_URL ?? ""), "refusing to run against a non-local database");
const suffix = Date.now().toString(36);
const users = { pro: `google:e2e-pro-${suffix}`, basic: `google:e2e-basic-${suffix}` };
const estimates = []; // every /api/extension/estimate request the panel makes, in order
const answers = []; // ...and every response that came back
const children = [];
let browser, panel, gallery, authorizePage, galleryTabId, estimateDelay = () => 0;
const serverLog = [];

function start(command, args, extraEnv) {
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env, ...extraEnv }, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { serverLog.push(...chunk.toString().split("\n")); if (serverLog.length > 2000) serverLog.splice(0, serverLog.length - 2000); });
  children.push(child);
  return child;
}
const liveSw = async () => browser.serviceWorkers().find(worker => worker.url().startsWith(`chrome-extension://${EXT_ID}/`)) ?? browser.waitForEvent("serviceworker", { timeout: 20000 });
const settle = (ms = 1500) => sleep(ms); // well past the 350 ms estimate debounce
const isEstimate = url => url.endsWith("/api/extension/estimate");

const galleryServers = await startGallery();
let keepAlive;
try {
  execFileSync(process.execPath, [path.join(ROOT, "extension/scripts/build-local.mjs"), "--site", ORIGIN, "--test-origins", `${GALLERY}/*`, "--grant-storage"], { cwd: ROOT, stdio: "inherit" });
  await writeFile(MODE_FILE, JSON.stringify({}));
  start(process.execPath, ["--import", "./extension/e2e/providers-stub.mjs", "node_modules/next/dist/bin/next", "dev", "-p", "3000"],
    { CHROME_EXTENSION_IDS: EXT_ID, NEXT_PUBLIC_APP_URL: ORIGIN, AUTH_URL: ORIGIN, DTI_STUB_MODE_FILE: MODE_FILE });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`${ORIGIN}/api/auth/config`)).ok) break; } catch { /* starting */ } await sleep(1000); if (i === 119) throw new Error("next dev did not start"); }
  execFileSync(process.execPath, ["--env-file=.env.local", "--import", "tsx", "extension/e2e/setup-db.mts", suffix], { cwd: ROOT, stdio: "pipe" });

  browser = await chromium.launchPersistentContext(path.join(EVIDENCE, "profile"), {
    executablePath: CHROME_PATH, headless: false, viewport: { width: 1280, height: 900 }, locale: "zh-CN",
    args: [`--disable-extensions-except=${ROOT}extension/.local`, `--load-extension=${ROOT}extension/.local`, "--no-first-run", "--no-default-browser-check", "--lang=zh-CN"],
  });
  const sw = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 20000 });
  assert(sw.url() === `chrome-extension://${EXT_ID}/background.js`, `service worker ${sw.url()}`);
  keepAlive = setInterval(() => { liveSw().then(worker => worker.evaluate(() => 1)).catch(() => {}); }, 8000);
  browser.on("request", request => { if (isEstimate(request.url())) estimates.push({ at: Date.now(), body: request.postDataJSON() ?? null }); });
  browser.on("response", response => { if (isEstimate(response.url())) answers.push({ at: Date.now(), status: response.status() }); });

  gallery = await browser.newPage();
  await gallery.goto(`${GALLERY}/?tab=gallery`);
  await gallery.waitForLoadState("networkidle");
  galleryTabId = await liveSw().then(worker => worker.evaluate(async () => (await chrome.tabs.query({ url: "http://127.0.0.1:8787/*" }))[0]?.id));
  assert(Number.isInteger(galleryTabId), "gallery tab id");
  panel = await browser.newPage();
  panel.on("pageerror", error => record("panel-error", "Uncaught error in the side panel", false, error.message));
  // Artificial latency on the estimate endpoint only. Nothing else is slowed or changed.
  await panel.route(url => url.pathname.endsWith("/api/extension/estimate"), async route => { await sleep(estimateDelay()); await route.continue(); });
  await panel.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=${galleryTabId}`);
  await panel.waitForSelector('[data-action="connect"]', { timeout: 20000 });

  const shot = name => panel.screenshot({ path: path.join(EVIDENCE, `${name}.png`), fullPage: true }).catch(() => {});
  const snap = async name => { await sleep(250); await shot(name); }; // after the 160 ms menu reveal
  const text = () => panel.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const bodyHas = (pattern, timeout = 15000) => panel.waitForFunction(source => new RegExp(source).test(document.body.innerText), pattern.source ?? pattern, { timeout });
  const chipHas = (pattern, timeout = 15000) => panel.waitForFunction(source => new RegExp(source).test(document.getElementById("account").innerText), pattern.source ?? pattern, { timeout });
  const setSession = async user => { await browser.clearCookies({ domain: "localhost" }); await browser.addCookies([await mintSessionCookie(env.AUTH_SECRET, user, { name: user === users.pro ? "E2E Pro" : "E2E Basic" })]); };
  const scenario = async (id, title, run) => {
    if (ONLY.size && !ONLY.has(id)) return;
    try { await run(); record(id, title, true); }
    catch (error) {
      const dump = await panel.evaluate(() => JSON.stringify({ busy: __dti.state.busy, mode: __dti.state.mode, menu: __dti.state.menu ?? null, prefs: __dti.state.prefs, estimate: __dti.state.tabs.get(__dti.state.tabId)?.batch?.estimate ?? null, expanded: [...document.querySelectorAll('[aria-expanded="true"]')].map(n => n.dataset.dropdown ?? n.className), listbox: Boolean(document.getElementById("dropdown-list")), active: document.activeElement?.dataset?.dropdown ?? document.activeElement?.tagName, text: document.body.innerText.replace(/\s+/g, " ").slice(0, 200) })).catch(() => "n/a");
      record(id, title, false, `${error.message.split("\n")[0]} · ${dump}`);
      await shot(`FAIL-${id}`);
    }
  };
  const connect = async () => {
    const opened = browser.waitForEvent("page");
    await Promise.race([panel.click('[data-action="connect"]'), sleep(5000).then(() => "click pending")]);
    authorizePage = await opened;
    await authorizePage.waitForURL(/\/extension\/authorize\?client=/, { timeout: 20000 });
    await authorizePage.waitForSelector("text=Authorize extension", { timeout: 30000 });
    await authorizePage.click("text=Authorize extension");
    await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
    await panel.waitForFunction(() => /积分|credits/.test(document.getElementById("account").innerText), null, { timeout: 20000 });
  };
  // Panel-state helpers through the same functions and DOM the UI uses.
  const batchState = () => panel.evaluate(() => { const b = __dti.state.tabs.get(__dti.state.tabId)?.batch; return b ? { selected: [...b.selected], estimate: b.estimate, view: b.view, scanned: b.scanned } : null; });
  const selectFromMenu = srcUrl => liveSw().then(worker => worker.evaluate(async ([tabId, srcUrl]) => {
    await chrome.storage.session.set({ [`selection:${tabId}`]: { kind: "image", srcUrl, at: Date.now() } });
    await chrome.runtime.sendMessage({ type: "dti:selection", tabId });
  }, [galleryTabId, srcUrl]));
  const menu = () => panel.evaluate(() => ({ listbox: Boolean(document.getElementById("dropdown-list")), expanded: [...document.querySelectorAll('[data-dropdown][aria-expanded="true"]')].map(n => n.dataset.dropdown), active: document.activeElement?.dataset?.dropdown ?? document.activeElement?.tagName ?? "", activeId: document.activeElement?.getAttribute?.("aria-activedescendant") ?? null, options: [...document.querySelectorAll('#dropdown-list [role="option"]')].map(n => ({ value: n.dataset.value, selected: n.getAttribute("aria-selected"), active: n.classList.contains("active"), text: n.textContent.replace(/\s+/g, " ").trim() })), headings: [...document.querySelectorAll("#dropdown-list .dropdown-heading")].map(n => n.textContent.trim()) }));
  const isOpen = async field => { const m = await menu(); return m.listbox && m.expanded.length === 1 && m.expanded[0] === field; };
  const open = async field => { await panel.click(`[data-dropdown="${field}"]`); await panel.waitForSelector("#dropdown-list", { timeout: 3000 }); };
  const choose = async (field, value) => { await open(field); await panel.click(`#dropdown-list [role="option"][data-value="${value}"]`); await panel.waitForSelector("#dropdown-list", { state: "detached", timeout: 3000 }); };
  const triggerValue = field => panel.getAttribute(`[data-dropdown="${field}"]`, "data-value");
  const triggerText = field => panel.textContent(`[data-dropdown="${field}"] > span`);
  const storedPrefs = () => liveSw().then(worker => worker.evaluate(() => chrome.storage.local.get("prefs").then(data => data.prefs)));
  const waitRequests = async (count, from, timeout = 10000) => { const deadline = Date.now() + timeout; while (estimates.length - from < count) { if (Date.now() > deadline) throw new Error(`expected ${count} estimate request(s), saw ${estimates.length - from}`); await sleep(25); } };
  const waitAnswers = async (count, from, timeout = 10000) => { const deadline = Date.now() + timeout; while (answers.length - from < count) { if (Date.now() > deadline) throw new Error(`expected ${count} estimate response(s), saw ${answers.length - from}`); await sleep(25); } await sleep(150); };
  const checked = () => panel.$$eval('input[data-field="selected"]:checked', nodes => nodes.map(n => n.value));
  const setCheckedCount = async n => { for (const key of await checked()) await panel.uncheck(`input[data-field="selected"][value=${JSON.stringify(key)}]`); const all = await panel.$$eval('input[data-field="selected"]', nodes => nodes.map(n => n.value)); for (const key of all.slice(0, n)) await panel.check(`input[data-field="selected"][value=${JSON.stringify(key)}]`); };
  const actionText = () => panel.textContent("#action");

  // ------------------------------------------------------------------ scenarios
  await setSession(users.pro);
  await scenario("D1", "Page images: the estimate is requested once per plan, not after every render", async () => {
    await connect();
    await chipHas(/Pro · \d+ 积分/);
    const start = estimates.length;
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    assert(await triggerValue("type") === "alt" && await triggerValue("language") === "English", `defaults on a fresh profile: ${await triggerValue("type")} / ${await triggerValue("language")}`);
    assert(await triggerText("type") === "替代文本 · ALT" && await triggerText("language") === "English", "labels in the panel language");
    await waitAnswers(1, start);
    await settle(3000);
    const afterScan = estimates.length - start;
    assert(afterScan === 1, `after the scan and 3 s idle: ${afterScan} estimate request(s) (1.0.4 made 7 in that time; expected 1)`);
    // Deselect one image → exactly one new request for the new count, then silence.
    const first = await panel.$('input[data-field="selected"]:checked');
    await first.click();
    await waitAnswers(1, start + 1);
    await settle(2500);
    const afterChange = estimates.length - start;
    assert(afterChange === 2, `after one selection change and 2.5 s idle: ${afterChange} (expected 2)`);
    assert(JSON.stringify(estimates[start].body) === JSON.stringify({ count: 2, batch: true }) && JSON.stringify(estimates[start + 1].body) === JSON.stringify({ count: 1, batch: true }), `request bodies ${JSON.stringify(estimates.slice(start).map(e => e.body))}`);
    assert((await batchState()).estimate?.key === "1", "the stored estimate is the one for the current plan");
    await shot("D1-batch-select");
  });

  await scenario("D2", "Type menu stays open while a delayed estimate is pending and arrives; the choice is kept", async () => {
    const start = estimates.length, answered = answers.length;
    estimateDelay = () => 1500;
    // A plan change starts a (now slow) estimate; open the type menu within the debounce window.
    await setCheckedCount(2);
    await open("type");
    const before = await menu();
    assert(before.expanded.join() === "type" && before.active === "type", `menu open and focused on the trigger: ${JSON.stringify(before)}`);
    await waitRequests(1, start);
    await sleep(500); // the request is in flight
    assert(await isOpen("type"), "menu closed while the estimate was pending");
    await waitAnswers(1, answered);
    assert(await isOpen("type"), "menu closed when the estimate arrived");
    const after = await menu();
    assert(after.active === "type" && after.activeId, `focus left the trigger across the re-render: ${JSON.stringify(after)}`);
    assert(after.options.length === 4 && after.options.some(o => o.value === "alt" && o.selected === "true"), `batch menu lists the four shared types: ${JSON.stringify(after.options)}`);
    assert((await batchState()).estimate?.key === "2", "the response was stored while the menu was open");
    await snap("D2-type-menu-open-after-estimate");
    await panel.click('#dropdown-list [role="option"][data-value="short"]');
    await panel.waitForSelector("#dropdown-list", { state: "detached", timeout: 3000 });
    assert(await triggerValue("type") === "short" && (await storedPrefs())?.type === "short", `type kept: trigger ${await triggerValue("type")}, stored ${JSON.stringify(await storedPrefs())}`);
    assert(!(await menu()).listbox && (await menu()).active === "type", "menu closed and focus back on the trigger");
    await settle(2000);
    assert(estimates.length - start === 1, `changing an ordinary type does not change the plan: ${estimates.length - start} request(s) (expected 1)`);
    assert(/批量生成 2 张\s*20 积分/.test(await actionText()), await actionText());
    await shot("D2-type-chosen");
    estimateDelay = () => 0;
  });

  await scenario("D3", "Language menu stays open across a delayed estimate and while hovering; the choice is kept", async () => {
    const start = estimates.length, answered = answers.length;
    await setCheckedCount(1); // plan change → new estimate (1.5 s)
    await open("language");
    await waitRequests(1, start);
    // Hover across the options while the estimate is pending: hovering never closes the menu.
    const boxes = await panel.$$eval('#dropdown-list [role="option"]', nodes => nodes.map(n => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, value: n.dataset.value }; }));
    for (const box of boxes.slice(0, 6)) { await panel.mouse.move(box.x, box.y); await sleep(120); assert(await isOpen("language"), `menu closed while hovering ${box.value}`); }
    await waitAnswers(1, answered);
    assert(await isOpen("language"), "menu closed when the estimate arrived");
    const m = await menu();
    assert(m.active === "language" && m.options.length === 11, `language menu: ${JSON.stringify(m)}`);
    assert(/^Français\s*French$/.test(m.options.find(o => o.value === "French")?.text), `native name with the English output name: ${JSON.stringify(m.options.find(o => o.value === "French"))}`);
    await snap("D3-language-menu-open-after-estimate");
    await panel.click('#dropdown-list [role="option"][data-value="French"]');
    await panel.waitForSelector("#dropdown-list", { state: "detached", timeout: 3000 });
    assert(await triggerValue("language") === "French" && (await storedPrefs())?.language === "French", `language kept: ${await triggerValue("language")}`);
    assert(await triggerText("language") === "Français", `trigger shows the native name: ${await triggerText("language")}`);
    await settle(2000);
    assert(estimates.length - start === 1, `language change with no stored results keeps the plan: ${estimates.length - start} (expected 1)`);
    await setCheckedCount(2);
    await choose("language", "English");
    assert(await triggerValue("language") === "English", "back to English");
    await waitAnswers(2, answered);
    estimateDelay = () => 0;
    await settle(500);
  });

  await scenario("D4", "Rapid switching: a late answer never overwrites a newer one; the final choice is kept; no request loop", async () => {
    estimateDelay = () => 0;
    await setCheckedCount(2);
    await settle(1000); // quiet: key "2" stored, nothing scheduled or in flight
    const start = estimates.length, answered = answers.length;
    // One deselect → request A (count 1) with a 1.5 s delay; one reselect → request B (count 2) answers first. A must be dropped.
    estimateDelay = () => 1500;
    const [key] = await checked();
    await panel.uncheck(`input[data-field="selected"][value=${JSON.stringify(key)}]`);
    await waitRequests(1, start);
    assert(answers.length === answered, "A still pending");
    estimateDelay = () => 50;
    await panel.check(`input[data-field="selected"][value=${JSON.stringify(key)}]`);
    await waitRequests(2, start);
    await waitAnswers(2, answered, 10000);
    await settle(1500);
    const stored = (await batchState()).estimate;
    assert(stored?.key === "2" && stored?.credits === 20, `the newer answer (2 images) is the one kept: ${JSON.stringify(stored)}`);
    assert(estimates.length - start === 2, `exactly two requests: ${estimates.length - start}`);
    assert(JSON.stringify(estimates[start].body) === JSON.stringify({ count: 1, batch: true }) && JSON.stringify(estimates[start + 1].body) === JSON.stringify({ count: 2, batch: true }), `A then B: ${JSON.stringify(estimates.slice(start).map(e => e.body))}`);
    // Rapid changes through the dropdowns: five choices back to back, then silence.
    estimateDelay = () => 0;
    const rapid = [["type", "detailed"], ["type", "social"], ["language", "Chinese"], ["type", "alt"], ["language", "English"]];
    for (const [field, value] of rapid) { await panel.click(`[data-dropdown="${field}"]`); await panel.click(`#dropdown-list [role="option"][data-value="${value}"]`); }
    await settle(2000);
    assert(await triggerValue("type") === "alt" && await triggerValue("language") === "English", `final choices kept: ${await triggerValue("type")} / ${await triggerValue("language")}`);
    const storedPrefsAfter = await storedPrefs();
    assert(storedPrefsAfter?.type === "alt" && storedPrefsAfter?.language === "English", `persisted ${JSON.stringify(storedPrefsAfter)}`);
    const m = await menu();
    assert(!m.listbox && m.expanded.length === 0, `no menu left open: ${JSON.stringify(m)}`);
    assert(estimates.length - start === 2, `ordinary type and language changes do not re-ask while the plan is unchanged: ${estimates.length - start}`);
    await shot("D4-after-rapid-switching");
  });

  await scenario("D5", "Switching modes or tabs while a menu is open closes it; nothing leaks; a pending answer lands in its own tab", async () => {
    estimateDelay = () => 0;
    await settle(1000);
    const start = estimates.length, answered = answers.length;
    estimateDelay = () => 1200;
    await open("type");
    await panel.click("#tab-single");
    await bodyHas(/选择一张图片|landscape\.jpg/);
    let m = await menu();
    assert(!m.listbox && m.expanded.length === 0, `menu survived the mode switch: ${JSON.stringify(m)}`);
    assert((await panel.$$("#dropdown-list")).length === 0 && (await panel.evaluate(() => document.getElementById("menu-layer").childElementCount)) === 0, "menu layer is empty after the mode switch");
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    await open("language");
    // Open the menu, then start a slow estimate by changing the plan programmatically (no pointer to close the menu).
    await panel.evaluate(() => { __dti.state.tabs.get(__dti.state.tabId).batch.estimate = null; __dti.render(); });
    await waitRequests(1, start);
    const other = await browser.newPage();
    await other.goto(`${GALLERY}/other.html?tab=other`); await other.waitForLoadState("networkidle");
    const otherId = await liveSw().then(worker => worker.evaluate(async pattern => (await chrome.tabs.query({ url: pattern }))[0]?.id, "http://127.0.0.1:8787/other.html*"));
    assert(Number.isInteger(otherId), "other tab id");
    await panel.evaluate(tab => __dti.switchTab(tab), { id: otherId, url: `${GALLERY}/other.html?tab=other`, title: "other" });
    await sleep(200);
    m = await menu();
    assert(!m.listbox && m.expanded.length === 0, `menu survived the browser tab switch: ${JSON.stringify(m)}`);
    await waitAnswers(1, answered); // the slow answer for the first tab arrives while another tab is shown
    await sleep(200);
    m = await menu();
    assert(!m.listbox && m.expanded.length === 0, "a response for another tab re-opened nothing");
    const otherBatch = await panel.evaluate(() => __dti.state.tabs.get(__dti.state.tabId)?.batch ?? null);
    assert(!otherBatch?.estimate, `the first tab's estimate leaked into the other tab: ${JSON.stringify(otherBatch)}`);
    await panel.evaluate(tab => __dti.switchTab(tab), { id: galleryTabId, url: `${GALLERY}/?tab=gallery`, title: "gallery" });
    await bodyHas(/页面图片 · 4/);
    await waitAnswers(1, answered + 1, 10000); // back on its tab, the plan asks again
    const expected = String(Math.max(1, (await checked()).length));
    assert((await batchState()).estimate?.key === expected, `estimate re-requested for its own tab: ${JSON.stringify((await batchState()).estimate)} (expected key ${expected})`);
    await open("type");
    await panel.keyboard.press("Escape");
    m = await menu();
    assert(!m.listbox && m.active === "type", `Escape closes and returns focus: ${JSON.stringify(m)}`);
    await other.close();
    estimateDelay = () => 0;
  });

  await scenario("D6", "Keyboard: Enter/Space/ArrowDown open, arrows move, Enter selects, Escape closes and refocuses, Tab moves on", async () => {
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    await choose("type", "alt");
    await panel.focus('[data-dropdown="type"]');
    await panel.keyboard.press("Enter");
    await panel.waitForSelector("#dropdown-list");
    assert((await menu()).expanded.join() === "type", "Enter opens");
    await sleep(250);
    assert((await menu()).listbox, "the click synthesized for Enter did not toggle the menu closed");
    let m = await menu();
    assert(m.options.find(o => o.active)?.value === "alt" && m.activeId === "dropdown-option-0", `opens on the current value: ${JSON.stringify(m)}`);
    await panel.keyboard.press("ArrowDown");
    m = await menu();
    assert(m.options.find(o => o.active)?.value === "short" && m.activeId === "dropdown-option-1", `ArrowDown moves: ${JSON.stringify(m)}`);
    await panel.keyboard.press("End");
    assert((await menu()).options.find(o => o.active)?.value === "social", "End → last");
    await panel.keyboard.press("Home");
    assert((await menu()).options.find(o => o.active)?.value === "alt", "Home → first");
    await panel.keyboard.press("ArrowUp");
    assert((await menu()).options.find(o => o.active)?.value === "social", "ArrowUp wraps to the last");
    await panel.keyboard.press("ArrowDown");
    await panel.keyboard.press("ArrowDown"); // → short
    await panel.keyboard.press("Enter");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    assert(await triggerValue("type") === "short", `Enter selects the active option: ${await triggerValue("type")}`);
    assert((await menu()).active === "type", "focus returns to the trigger after choosing");
    await panel.keyboard.press("ArrowDown");
    await panel.waitForSelector("#dropdown-list");
    assert((await menu()).options.find(o => o.active)?.value === "short", "ArrowDown on a closed trigger opens on the current value");
    await panel.keyboard.press("Escape");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    assert((await menu()).active === "type" && await triggerValue("type") === "short", "Escape closes without changing and keeps focus on the trigger");
    await panel.keyboard.press(" ");
    await panel.waitForSelector("#dropdown-list");
    await sleep(250);
    assert((await menu()).listbox, "Space opens; the keyup click did not close it");
    await panel.keyboard.press("Tab");
    await panel.waitForSelector("#dropdown-list", { state: "detached" });
    m = await menu();
    assert(m.active === "language", `Tab closes and moves focus to the next control: ${JSON.stringify(m)}`);
    await panel.keyboard.press("Shift+Tab");
    assert((await menu()).active === "type", "Shift+Tab moves back");
    // Type-ahead on a closed trigger opens it on the first matching option.
    await panel.focus('[data-dropdown="language"]');
    await panel.keyboard.press("f");
    await panel.waitForSelector("#dropdown-list");
    assert((await menu()).options.find(o => o.active)?.value === "French", `type-ahead "f" → Français: ${JSON.stringify((await menu()).options)}`);
    await panel.keyboard.press("Escape");
    await choose("type", "alt");
    assert(await triggerValue("type") === "alt", "reset to alt");
    await panel.evaluate(() => document.activeElement.blur());
  });

  await scenario("D7", "Single image: type menu lists the four shared types and the three tasks; Q&A shows the question; language and prefs persist", async () => {
    await selectFromMenu(`${GALLERY}/images/landscape.jpg`);
    await bodyHas(/landscape\.jpg · 1600 × 1068/);
    await choose("type", "alt");
    await choose("language", "English");
    assert(await triggerValue("type") === "alt" && await triggerValue("language") === "English", `starting values ${await triggerValue("type")} / ${await triggerValue("language")}`);
    await open("type");
    const m = await menu();
    assert(m.options.length === 7 && m.options.slice(0, 4).map(o => o.value).join() === "alt,short,detailed,social" && m.options.slice(4).map(o => o.value).join() === "prompt,ocr,qa", `single-mode types: ${JSON.stringify(m.options)}`);
    assert(m.headings.length === 1 && m.headings[0] === "独立任务 · 分别计费", `tasks heading: ${JSON.stringify(m.headings)}`);
    await snap("D7-single-type-menu");
    await panel.click('#dropdown-list [role="option"][data-value="qa"]');
    await panel.waitForSelector('input[data-field="question"]', { timeout: 5000 });
    assert(/提交问题/.test(await actionText()) && (await menu()).active === "type", "Q&A shows the question field and the Ask button");
    await choose("type", "alt");
    assert((await panel.$('input[data-field="question"]')) === null, "question field gone after switching back to alt");
    await choose("language", "Chinese");
    assert(await triggerText("language") === "简体中文" && await triggerText("type") === "替代文本 · ALT", `labels: ${await triggerText("language")} / ${await triggerText("type")}`);
    const stored = await storedPrefs();
    assert(stored?.type === "alt" && stored?.language === "Chinese", `stored ${JSON.stringify(stored)}`);
    assert(/生成替代文本 · ALT/.test(await actionText()) && /10 积分/.test(await actionText()), `single cost: ${await actionText()}`);
    await panel.reload();
    await panel.waitForSelector('[data-dropdown="type"]', { timeout: 20000 });
    assert(await triggerValue("type") === "alt" && await triggerValue("language") === "Chinese", `after reload ${await triggerValue("type")} / ${await triggerValue("language")}`);
    await choose("language", "English");
    // Per-mode default: a task chosen in single mode is not offered in page-images mode, which falls back to ALT without touching the remembered choice.
    await choose("type", "qa");
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    assert(await triggerValue("type") === "alt" && await triggerText("type") === "替代文本 · ALT", `batch falls back to ALT: ${await triggerValue("type")} / ${await triggerText("type")}`);
    assert((await storedPrefs())?.type === "qa", "the remembered single-image choice is untouched");
    await open("type");
    assert((await menu()).options.length === 4, "page-images mode offers only the four shared types");
    await panel.keyboard.press("Escape");
    await panel.click("#tab-single");
    await bodyHas(/landscape\.jpg/);
    assert(await triggerValue("type") === "qa", "single mode shows the remembered task again");
    await choose("type", "alt");
  });

  await scenario("D8", "Page scan regression: rescan finds 4 images, selects the 2 missing-alt ones and asks for the estimate once", async () => {
    const start = estimates.length;
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    await panel.click('[data-action="scan"]');
    await bodyHas(/扫描完成/);
    const body = await text();
    assert(/跳过 2 张（未加载 0 · 隐藏 1 · 尺寸为零 1）/.test(body), `skip summary: ${body}`);
    assert((await checked()).length === 2 && /已有 ALT/.test(body) && /空 ALT/.test(body), "two missing-alt images selected by default");
    await waitAnswers(1, start);
    await settle(1500);
    assert(estimates.length - start === 1, `one estimate for the rescan: ${estimates.length - start}`);
    assert(/批量生成 2 张\s*20 积分/.test(await actionText()), await actionText());
    await shot("D8-after-rescan");
  });

  await scenario("D9", "Signed-in non-Pro account (1.0.7): the account change asks again, the batch button is enabled with the estimate, no Pro gate, the dropdowns still work", async () => {
    const start = estimates.length;
    await panel.click('[data-action="logout"]');
    await panel.waitForSelector('[data-action="connect"]');
    await setSession(users.basic);
    await connect();
    await chipHas(/\d+ 积分/);
    assert(!/Pro ·/.test(await panel.textContent("#account")), "a non-Pro account");
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/);
    await waitAnswers(1, start);
    await panel.waitForSelector('[data-action="run-batch"]', { timeout: 15000 });
    assert(/批量生成 2 张\s*20 积分/.test(await panel.textContent('[data-action="run-batch"]')), await panel.textContent('[data-action="run-batch"]'));
    assert((await panel.$$("button.primary[disabled]")).length === 0, "the batch button is enabled: no Pro gate");
    assert(!/需要 Pro|Pro 订阅/.test(await text()), `no Pro wording: ${await text()}`);
    const state = await batchState();
    assert(state.estimate?.canBatch === true && state.estimate?.sufficient === true && state.estimate?.isPro === false, `fresh answer for the new account ${JSON.stringify(state.estimate)}`);
    await settle(1500);
    assert(estimates.length - start === 1, `one request after the account change: ${estimates.length - start}`);
    await choose("type", "detailed");
    assert(await triggerValue("type") === "detailed" && await triggerText("type") === "详细描述", "type still selectable");
    await open("type");
    await snap("D9-non-pro-enabled-type-menu");
    await panel.keyboard.press("Escape");
    await choose("type", "alt");
  });

  await scenario("D10", "Screenshots: new dropdowns in Chinese and English at 320 px and 380 px, single and page-images modes", async () => {
    // Single mode with an image, batch mode with the scanned list; closed, type menu open, language menu open.
    const widths = [320, 380];
    for (const ui of ["zh", "en"]) {
      if ((await panel.evaluate(() => __dti.state.ui)) !== ui) { await panel.click("#ui-language"); await panel.waitForSelector("#dropdown-list"); await panel.click(`#dropdown-list [role="option"][data-value="${ui}"]`); await panel.waitForSelector("#dropdown-list", { state: "detached" }); }
      for (const width of widths) {
        await panel.setViewportSize({ width, height: 720 });
        await panel.click("#tab-single");
        await bodyHas(ui === "zh" ? /替代文本 · ALT/ : /Alt text/);
        await panel.evaluate(() => document.activeElement?.blur());
        await shot(`single-${width}-${ui}`);
        await panel.click('[data-dropdown="type"]');
        await panel.waitForSelector("#dropdown-list");
        await snap(`single-${width}-${ui}-type-open`);
        await panel.keyboard.press("Escape");
        await panel.click('[data-dropdown="language"]');
        await panel.waitForSelector("#dropdown-list");
        await snap(`single-${width}-${ui}-language-open`);
        await panel.keyboard.press("Escape");
        await panel.click("#tab-batch");
        await bodyHas(/页面图片 · 4|Page images · 4/);
        await panel.$('[data-dropdown="type"]').then(node => node.scrollIntoViewIfNeeded()); // the list scrolls; show the fields
        await panel.evaluate(() => document.activeElement?.blur());
        await shot(`batch-${width}-${ui}`);
        await panel.click('[data-dropdown="type"]');
        await panel.waitForSelector("#dropdown-list");
        await snap(`batch-${width}-${ui}-type-open`);
        await panel.keyboard.press("Escape");
        await panel.click('[data-dropdown="language"]');
        await panel.waitForSelector("#dropdown-list");
        await snap(`batch-${width}-${ui}-language-open`);
        await panel.keyboard.press("Escape");
      }
    }
    await panel.setViewportSize({ width: 1280, height: 900 });
    assert((await panel.$$("#dropdown-list")).length === 0, "no menu left open");
  });
  await writeFile(path.join(EVIDENCE, "estimate-log.json"), JSON.stringify({ requests: estimates, responses: answers }, null, 2));
} finally {
  clearInterval(keepAlive);
  await browser?.close().catch(() => {});
  for (const child of children) child.kill("SIGTERM");
  await galleryServers.close();
  await writeFile(path.join(EVIDENCE, "report.json"), JSON.stringify({ extensionId: EXT_ID, users, mode: "STUBBED", results, estimates, answers }, null, 2));
  const passed = results.filter(r => r.ok).length;
  console.log(`\n${passed}/${results.length} scenarios passed · evidence in ${EVIDENCE}`);
  process.exitCode = passed === results.length ? 0 : 1;
}

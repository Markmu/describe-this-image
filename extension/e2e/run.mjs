// End-to-end walkthrough of the extension in a real Chromium build against the local website
// (real routes, billing, moderation flow and database; external providers stubbed offline).
//   cd <repo> && node extension/e2e/run.mjs          # writes evidence/<timestamp>/
// Optional: EVIDENCE_DIR, PW_PATH (playwright module path), CHROME_PATH (Chromium that still
// loads extensions through --load-extension, e.g. Playwright's cached Chrome for Testing 145).
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { tmpdir } from "node:os";
import { startMockR2 } from "./mock-r2.mjs";
import { startCorsRelay } from "./cors-relay.mjs";
import { startGallery } from "./gallery.mjs";
import { mintSessionCookie } from "./session.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EXT_ID = "hdihappfehblojnnenpbeieniclbkjag";
const ORIGIN = "http://localhost:3000";
const GALLERY = "http://127.0.0.1:8787";
// Evidence (screenshots, CSV, logs, Chromium profile) must live outside the repository: the dev
// server watches the project directory and would thrash on the browser profile.
const EVIDENCE = process.env.EVIDENCE_DIR ?? path.join(tmpdir(), "dti-evidence", new Date().toISOString().replace(/[:.]/g, "-"));
const MODE_FILE = process.env.DTI_STUB_MODE_FILE ?? "/tmp/dti-e2e-mode.json";
const require = createRequire(import.meta.url);
const { chromium } = await import(process.env.PW_PATH ?? "/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs");
const CHROME_PATH = process.env.CHROME_PATH ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const sha = buffer => createHash("sha256").update(buffer).digest("hex");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const REAL = process.env.REAL_PROVIDERS === "1" || process.env.DIRECT_UPLOAD === "1"; // real Gemini/SeeAPI/R2; only the non-stub scenarios run
// DIRECT_UPLOAD=1: no relay, no mock, no host-resolver tricks. The extension uploads straight to the
// real R2 bucket host under the exact host permission (pre-granted in the harness build, because
// Playwright cannot click Chrome's native permission prompt) and the bucket CORS stays unchanged.
const DIRECT = process.env.DIRECT_UPLOAD === "1";
const uploads = [];
const generations = []; // every /api/extension/upload and /describe request with its response status, for the evidence
const pendingGenerations = new Map();
const isGeneration = url => /\/api\/extension\/(upload|describe)$/.test(url);
// Global watchdog: whatever is awaited, the run ends with a report instead of hanging.
const watchdog = setTimeout(() => { console.error("WATCHDOG: the run exceeded 30 minutes; aborting"); results.push({ id: "watchdog", title: "Run exceeded 30 minutes", ok: false, detail: "" }); process.exit(2); }, 30 * 60_000);

const results = [];
const record = (id, title, ok, detail = "") => { results.push({ id, title, ok, detail }); console.log(`${ok ? "✔" : "✖"} ${id} ${title}${detail ? ` — ${detail}` : ""}`); };
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const setMode = mode => writeFile(MODE_FILE, JSON.stringify(mode));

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
const users = { basic: `google:e2e-basic-${suffix}`, pro: `google:e2e-pro-${suffix}`, poor: `google:e2e-poor-${suffix}` };
const requestLog = [];
const children = [];
let browser, panel, gallery, authorizePage, galleryTabId;

const serverLog = [];
function start(command, args, extraEnv, name) {
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env, ...extraEnv }, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { serverLog.push(...chunk.toString().split("\n")); if (serverLog.length > 4000) serverLog.splice(0, serverLog.length - 4000); });
  children.push({ child, name });
  return child;
}
async function liveSw() {
  return browser.serviceWorkers().find(worker => worker.url().startsWith(`chrome-extension://${EXT_ID}/`)) ?? browser.waitForEvent("serviceworker", { timeout: 20000 });
}
async function dbQuery(sql, params = []) {
  const pg = require(require.resolve("pg", { paths: [ROOT] }));
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try { return (await client.query(sql, params)).rows; } finally { await client.end(); }
}
async function selectFromMenu(srcUrl) {
  // Same effect as the context-menu handler: a pending selection for this tab plus a notification.
  await liveSw().then(worker => worker.evaluate(async ([tabId, srcUrl]) => {
    await chrome.storage.session.set({ [`selection:${tabId}`]: { kind: "image", srcUrl, at: Date.now() } });
    await chrome.runtime.sendMessage({ type: "dti:selection", tabId });
  }, [galleryTabId, srcUrl]));
}

const relay = REAL && !DIRECT ? await startCorsRelay(`${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`) : null;
const r2 = DIRECT ? { objects: new Map(), puts: [], close: async () => {} } : relay ? { ...relay, httpsPort: relay.port, objects: new Map(), puts: [] } : await startMockR2();
const galleryServers = await startGallery();
let keepAlive;
try {
  execFileSync(process.execPath, [path.join(ROOT, "extension/scripts/build-local.mjs"), "--site", ORIGIN, "--test-origins", `${GALLERY}/*`, "--grant-storage"], { cwd: ROOT, stdio: "inherit" }); // the harness cannot click Chrome's native prompt
  await setMode({});
  start(process.execPath, [...(REAL ? [] : ["--import", "./extension/e2e/providers-stub.mjs"]), "node_modules/next/dist/bin/next", "dev", "-p", "3000"],
    { CHROME_EXTENSION_IDS: EXT_ID, NEXT_PUBLIC_APP_URL: ORIGIN, AUTH_URL: ORIGIN, DTI_STUB_MODE_FILE: MODE_FILE }, "next");
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`${ORIGIN}/api/auth/config`)).ok) break; } catch { /* starting */ } await sleep(1000); if (i === 119) throw new Error("next dev did not start"); }
  const setup = execFileSync(process.execPath, ["--env-file=.env.local", "--import", "tsx", "extension/e2e/setup-db.mts", suffix], { cwd: ROOT }).toString();
  const fixture = JSON.parse(setup.slice(setup.indexOf("{"))).summary;
  assert(fixture.basic.remaining === 60 && fixture.basic.isPro === false && fixture.basic.canBatch && fixture.pro.canBatch && fixture.poor.remaining === 10, `fixtures ${JSON.stringify(fixture)}`);

  browser = await chromium.launchPersistentContext(path.join(EVIDENCE, "profile"), {
    executablePath: CHROME_PATH, headless: false, viewport: { width: 1280, height: 900 }, locale: "zh-CN",
    args: [`--disable-extensions-except=${ROOT}extension/.local`, `--load-extension=${ROOT}extension/.local`, "--no-first-run", "--no-default-browser-check", "--lang=zh-CN",
      ...(DIRECT ? [] : [`--host-resolver-rules=MAP ${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com 127.0.0.1:${r2.httpsPort}`, "--ignore-certificate-errors"])],
  });
  const sw = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 20000 });
  assert(sw.url() === `chrome-extension://${EXT_ID}/background.js`, `service worker ${sw.url()}`);
  keepAlive = setInterval(() => { liveSw().then(worker => worker.evaluate(() => 1)).catch(() => {}); }, 8000);
  browser.on("request", request => {
    const url = request.url();
    if (url.startsWith(ORIGIN) || url.includes("r2.cloudflarestorage.com")) requestLog.push({ url, method: request.method(), cookie: Object.keys(request.headers()).some(name => name.toLowerCase() === "cookie"), size: request.postDataBuffer()?.length ?? 0 });
    if (isGeneration(url)) { const entry = { at: new Date().toISOString(), kind: url.split("/").pop(), body: request.postDataJSON() ?? null, status: null }; generations.push(entry); pendingGenerations.set(request, entry); }
  });
  browser.on("response", response => { const entry = pendingGenerations.get(response.request()); if (entry) entry.status = response.status(); });
  browser.on("requestfailed", request => { const entry = pendingGenerations.get(request); if (entry) entry.status = `failed: ${request.failure()?.errorText}`; });
  // The signed storage URL the website issues points at the real bucket host. In stub mode Chromium
  // maps it to the local mock (CORS listed there); in REAL mode to the local relay; in DIRECT mode
  // nothing is mapped and the upload goes to the real bucket under the extension's host permission.
  browser.on("response", async response => {
    const request = response.request();
    if (!request.url().includes("r2.cloudflarestorage.com") || request.method() !== "PUT") return;
    const headers = await request.allHeaders().catch(() => ({}));
    uploads.push({ host: new URL(request.url()).host, method: request.method(), status: response.status(), origin: headers.origin ?? null,
      contentType: headers["content-type"] ?? null, ifNoneMatch: headers["if-none-match"] ?? null, contentLength: Number(headers["content-length"] ?? 0), at: new Date().toISOString() });
  });

  gallery = await browser.newPage();
  await gallery.goto(`${GALLERY}/?tab=gallery`);
  await gallery.waitForLoadState("networkidle");
  galleryTabId = await liveSw().then(worker => worker.evaluate(async () => (await chrome.tabs.query({ url: "http://127.0.0.1:8787/*" }))[0]?.id));
  assert(Number.isInteger(galleryTabId), "gallery tab id");
  panel = await browser.newPage();
  panel.setDefaultTimeout(20_000);
  panel.on("pageerror", error => record("panel-error", "Uncaught error in the side panel", false, error.message));
  await panel.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=${galleryTabId}`);
  await panel.waitForSelector('[data-action="connect"]', { timeout: 20000 });

  const text = () => panel.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const chip = () => panel.evaluate(() => document.getElementById("account").innerText);
  const shot = name => panel.screenshot({ path: path.join(EVIDENCE, `${name}.png`), fullPage: true }).catch(() => {});
  const bodyHas = (pattern, timeout = 30000) => panel.waitForFunction(source => new RegExp(source).test(document.body.innerText), pattern.source ?? pattern, { timeout });
  const chipHas = (pattern, timeout = 15000) => panel.waitForFunction(source => new RegExp(source).test(document.getElementById("account").innerText), pattern.source ?? pattern, { timeout });
  const setSession = async user => { await browser.clearCookies({ domain: "localhost" }); await browser.addCookies([await mintSessionCookie(env.AUTH_SECRET, user, { name: user === users.pro ? "E2E Pro" : "E2E Basic" })]); };
  const STUB_ONLY = new Set(["S6", "S6a", "S9", "S10", "S11", "S12", "S15", "S16", "S17", "S18", "S19", "S20"]);
  const DIRECT_ONLY = new Set(["S21"]);
  const scenario = async (id, title, run, timeoutMs = 360_000) => {
    if (REAL && STUB_ONLY.has(id)) { console.log(`· ${id} skipped in REAL_PROVIDERS mode`); return; }
    if (!DIRECT && DIRECT_ONLY.has(id)) { console.log(`· ${id} skipped (DIRECT_UPLOAD=1 only)`); return; }
    let timer;
    try { await Promise.race([run(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`scenario exceeded ${timeoutMs / 1000} s`)), timeoutMs); })]); record(id, title, true); }
    catch (error) {
      const session = await liveSw().then(w => w.evaluate(() => chrome.storage.session.get(null))).then(data => JSON.stringify(data).slice(0, 300)).catch(() => "n/a");
      const dump = "session=" + session + " " + await panel.evaluate(() => JSON.stringify({ busy: __dti.state.busy, mode: __dti.state.mode, auth: __dti.state.authState, serviceError: __dti.state.serviceError, tab: __dti.state.tabId, batch: __dti.state.tabs.get(__dti.state.tabId)?.batch ? Object.keys(__dti.state.tabs.get(__dti.state.tabId).batch) : null, single: __dti.state.tabs.get(__dti.state.tabId)?.single?.image?.fileName ?? null, text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) })).catch(() => "n/a");
      record(id, title, false, `${error.message.split("\n")[0]} · ${dump}`);
      await shot(`FAIL-${id}`);
    } finally { clearTimeout(timer); }
  };
  const connect = async () => {
    const opened = browser.waitForEvent("page");
    // The click handler opens a new tab; the panel tab goes to the background mid-event, which can
    // leave Playwright's click waiting. The click itself has been dispatched, so race it.
    await Promise.race([panel.click('[data-action="connect"]'), sleep(5000).then(() => "click pending")]);
    authorizePage = await opened;
    await authorizePage.waitForURL(/\/extension\/authorize\?client=/, { timeout: 20000 });
    await authorizePage.waitForSelector("text=Authorize extension", { timeout: 30000 });
    await authorizePage.screenshot({ path: path.join(EVIDENCE, "authorize-page.png") });
    await authorizePage.click("text=Authorize extension");
    await authorizePage.waitForSelector("text=Extension connected", { timeout: 30000 });
    await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
    await panel.waitForFunction(() => /积分|credits/.test(document.getElementById("account").innerText), null, { timeout: 20000 });
  };
  const tabIdFor = urlPattern => liveSw().then(worker => worker.evaluate(async pattern => (await chrome.tabs.query({ url: pattern }))[0]?.id, urlPattern));
  const extHeaders = async () => {
    const auth = await liveSw().then(worker => worker.evaluate(() => chrome.storage.local.get("auth").then(data => data.auth)));
    return { Origin: `chrome-extension://${EXT_ID}`, "Content-Type": "application/json", Authorization: `Bearer ${auth.accessToken}` };
  };

  // ------------------------------------------------------------------ scenarios
  await setSession(users.basic);
  await scenario("S1", "Login: connect → website authorization page → one-time code delivered → signed in; no cookie copied", async () => {
    await connect();
    assert(/60 积分/.test(await chip()), `chip "${await chip()}"`);
    assert((await dbQuery("SELECT count(*)::int AS n FROM extension_grants WHERE user_id=$1 AND revoked_at IS NULL", [users.basic]))[0].n === 1, "one active grant");
    assert((await dbQuery("SELECT count(*)::int AS n FROM extension_codes c JOIN extension_grants g ON g.id=c.grant_id WHERE g.user_id=$1 AND c.used_at IS NOT NULL", [users.basic]))[0].n === 1, "code consumed");
    const stored = JSON.stringify(await liveSw().then(worker => worker.evaluate(() => chrome.storage.local.get(null))));
    assert(/accessToken/.test(stored) && /refreshToken/.test(stored) && !/authjs\.session-token/.test(stored), "extension storage holds only its own tokens");
    await shot("S1-logged-in");
  });

  await scenario("S2", "Website and extension balance agree (session API vs /api/usage and the account page)", async () => {
    const ext = await panel.evaluate(() => __dti.state.session.usage);
    const web = await authorizePage.evaluate(async () => (await fetch("/api/usage", { cache: "no-store" })).json());
    assert(ext.remaining === web.remaining && ext.isPro === web.isPro && ext.canBatch === web.canBatch, `extension ${JSON.stringify(ext)} vs website ${JSON.stringify(web)}`);
    await authorizePage.goto(`${ORIGIN}/account/plans`);
    await authorizePage.waitForFunction(n => document.body.innerText.includes(n), String(web.remaining), { timeout: 30000 });
    await authorizePage.screenshot({ path: path.join(EVIDENCE, "S2-account-plans.png") });
  });

  await scenario("S3", "Right-click “描述这张图片”: the panel shows that tab's image (name, size) awaiting confirmation", async () => {
    await selectFromMenu(`${GALLERY}/images/landscape.jpg`);
    await bodyHas(/landscape\.jpg · 1600 × 1068/, 10000);
    assert(/不上传网页 HTML、Cookie 或浏览记录/.test(await text()), "privacy notice before sending");
    await shot("S3-single-selected");
  });

  await scenario("S4", "Single generation: estimate 10 credits → upload → result; balance 60 → 50; history saved", async () => {
    await panel.click('[data-action="generate-single"]');
    await panel.waitForSelector('textarea[data-field="result"]', { timeout: 60000 });
    const value = await panel.inputValue('textarea[data-field="result"]');
    assert(value.length > 8 && (REAL || /^Alt [0-9a-f]{8}$/.test(value)), `result "${value}"`);
    await chipHas(/50 积分/);
    const history = await dbQuery("SELECT h.outputs->>'alt' AS alt, r.status, r.batch FROM description_history h JOIN usage_reservations r ON r.id=h.id WHERE r.owner_id=$1", [`user:${users.basic}`]);
    assert(history.length === 1 && history[0].alt === value && history[0].status === "completed" && history[0].batch === false, JSON.stringify(history));
    await shot("S4-single-result");
  });

  await scenario("S5", "Batch scan: 4 images (2 skipped), two missing-alt selected by default, empty-alt hint, reuse → estimate 10", async () => {
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/, 15000);
    const body = await text();
    assert(/跳过 2 张（未加载 0 · 隐藏 1 · 尺寸为零 1）/.test(body), `skip summary: ${body}`);
    const checked = await panel.$$eval('input[data-field="selected"]:checked', nodes => nodes.map(n => n.value));
    assert(checked.length === 2 && checked.every(v => /landscape|portrait/.test(v)), `default selection ${JSON.stringify(checked)}`);
    assert(/空 ALT 可能代表装饰图/.test(body) && /已有 ALT/.test(body) && /空 ALT/.test(body), "alt badges and hint");
    assert(/复用本次会话的 1 张结果/.test(body), "reuse note");
    assert(/批量生成 1 张\s*10 积分/.test(await panel.textContent('[data-action="run-batch"]')), await panel.textContent('[data-action="run-batch"]'));
    await shot("S5-batch-defaults");
  });

  await scenario("S6", "Non-Pro account with credits: the estimate is sufficient, no Pro gate; the batch runs (50 → 40), is recorded as a batch, and CSV exports it", async () => {
    await panel.waitForSelector('[data-action="run-batch"]', { timeout: 15000 });
    assert(/批量生成 1 张\s*10 积分/.test(await panel.textContent('[data-action="run-batch"]')), await panel.textContent('[data-action="run-batch"]'));
    assert(!/需要 Pro/.test(await text()), `no Pro requirement shown: ${await text()}`);
    assert((await panel.$$('button.primary[disabled]')).length === 0, "the batch button is enabled for a non-Pro account");
    await panel.click('[data-action="run-batch"]');
    await bodyHas(/完成 1 张/, 90000);
    await chipHas(/40 积分/);
    const rows = await dbQuery("SELECT r.batch, r.status FROM usage_reservations r JOIN description_history h ON h.id=r.id WHERE r.owner_id=$1 ORDER BY r.created_at, r.id", [`user:${users.basic}`]);
    assert(JSON.stringify(rows) === JSON.stringify([{ batch: false, status: "completed" }, { batch: true, status: "completed" }]), JSON.stringify(rows));
    const [download] = await Promise.all([panel.waitForEvent("download"), panel.click('[data-action="csv"]')]);
    const file = path.join(EVIDENCE, "image-descriptions-non-pro.csv");
    await download.saveAs(file);
    const lines = (await readFile(file, "utf8")).slice(1).split("\r\n");
    // The landscape result from S4 is reused by its content key, and the new portrait row joins it.
    assert(lines.length === 3 && lines[0] === '"File name","Original alt","Language","Alt text","Caption","Detailed description","Social caption"' && lines[1].startsWith('"landscape.jpg","[missing]","English","') && lines[2].startsWith('"portrait.jpg","[missing]","English","'), lines.join(" | ").slice(0, 300));
    await shot("S6-non-pro-batch-done");
  });

  await scenario("S6a", "Insufficient balance on a non-Pro account: the batch button is disabled and an API batch is refused with QUOTA_EXCEEDED, nothing charged; one affordable image still runs", async () => {
    await panel.click('[data-action="logout"]');
    await panel.waitForSelector('[data-action="connect"]');
    assert((await dbQuery("SELECT count(*)::int AS n FROM extension_grants WHERE user_id=$1 AND revoked_at IS NOT NULL", [users.basic]))[0].n === 1, "grant revoked");
    await setSession(users.poor);
    await connect();
    await chipHas(/10 积分/);
    const reserved = async () => (await dbQuery("SELECT count(*)::int AS n FROM usage_reservations WHERE owner_id=$1", [`user:${users.poor}`]))[0].n;
    const startCount = await reserved();
    // Two images need 20 credits; the account has 10. A fresh page scan (the per-tab state outlives the account
    // switch) selects both; the server estimate disables the button and nothing is sent.
    await gallery.reload(); await gallery.waitForLoadState("networkidle");
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 4/, 15000);
    await panel.waitForSelector('button.primary[disabled]', { timeout: 15000 });
    assert(/积分不足/.test(await panel.textContent("button.primary")), await panel.textContent("button.primary"));
    assert(!/需要 Pro/.test(await text()), "the disabled state is about credits, not Pro");
    assert(await reserved() === startCount, "nothing was reserved while the button was disabled");
    // Deselect one image: 10 credits are enough for one, which then runs.
    const checkedKeys = await panel.$$eval('input[data-field="selected"]:checked', nodes => nodes.map(n => n.value));
    await panel.uncheck(`input[data-field="selected"][value=${JSON.stringify(checkedKeys[0])}]`);
    await panel.waitForSelector('[data-action="run-batch"]', { timeout: 15000 });
    await panel.click('[data-action="run-batch"]');
    await bodyHas(/完成 1 张/, 90000);
    await chipHas(/0 积分/);
    assert(await reserved() === startCount + 1, "exactly one new reservation");
    // The same rule at the API, with the balance now below the price of one image: a batch is refused before any charge.
    const headers = await extHeaders();
    const image = await readFile(path.join(ROOT, "public/images/editorial/infographic.jpg"));
    const ticket = await (await fetch(`${ORIGIN}/api/extension/upload`, { method: "POST", headers, body: JSON.stringify({ type: "image/jpeg", size: image.length, batch: true }) })).json();
    const put = await fetch(ticket.url.replace(/^https:\/\/[^/]+/, `http://127.0.0.1:${r2.port}`), { method: "PUT", headers: { ...ticket.headers, Origin: `chrome-extension://${EXT_ID}` }, body: image });
    assert(put.ok, `PUT ${put.status}`);
    const refused = await fetch(`${ORIGIN}/api/extension/describe`, { method: "POST", headers, body: JSON.stringify({ uploadToken: ticket.uploadToken, language: "English", batch: true, idempotencyKey: createHash("sha256").update(`e2e-poor-${suffix}`).digest("hex").slice(0, 32) }) });
    const refusedData = await refused.json();
    assert(refused.status === 429 && refusedData.code === "QUOTA_EXCEEDED", `${refused.status} ${JSON.stringify(refusedData)}`);
    assert(await reserved() === startCount + 1, `the refused batch charged nothing (${startCount + 1} → ${await reserved()})`);
    await shot("S6a-poor-one-image");
  });

  await scenario("S6b", "Logout revokes the grant; login as a Pro account shows Pro status", async () => {
    await panel.click('[data-action="logout"]');
    await panel.waitForSelector('[data-action="connect"]');
    assert((await dbQuery("SELECT count(*)::int AS n FROM extension_grants WHERE user_id=$1 AND revoked_at IS NOT NULL", [users.poor]))[0].n === 1, "grant revoked");
    await setSession(users.pro);
    await connect();
    await chipHas(/Pro · 60 积分/);
  });

  await scenario("S7", "Pro batch: fresh session estimates 20 credits for 2 images; progress; both rows kept; 60 → 40", async () => {
    await gallery.reload(); await gallery.waitForLoadState("networkidle");
    await panel.click("#tab-batch");
    await panel.waitForSelector('[data-action="run-batch"]', { timeout: 15000 });
    assert(/批量生成 2 张\s*20 积分/.test(await panel.textContent('[data-action="run-batch"]')), await panel.textContent('[data-action="run-batch"]'));
    await panel.click('[data-action="run-batch"]');
    await panel.waitForSelector('[data-action="stop"]', { timeout: 15000 });
    await shot("S7-batch-running");
    await bodyHas(/完成 2 张/, 90000);
    const rows = await panel.$$eval(".result", nodes => nodes.map(n => n.innerText.replace(/\s+/g, " ")));
    assert(rows.length === 2 && rows.every(r => (REAL ? /^(landscape|portrait)\.jpg \S.{8,}/ : /^(landscape|portrait)\.jpg Alt [0-9a-f]{8}/).test(r)), JSON.stringify(rows));
    await chipHas(/Pro · 40 积分/);
    await shot("S7-batch-done");
  });

  await scenario("S8", "CSV export (UTF-8 BOM, formula-escaped headers) keeps both rows with file name, original alt and language; copy all", async () => {
    const [download] = await Promise.all([panel.waitForEvent("download"), panel.click('[data-action="csv"]')]);
    const file = path.join(EVIDENCE, "image-descriptions.csv");
    await download.saveAs(file);
    const csv = await readFile(file, "utf8");
    const lines = csv.slice(1).split("\r\n");
    assert(lines.length === 3, `lines ${lines.length}`);
    assert(lines[0] === '"File name","Original alt","Language","Alt text","Caption","Detailed description","Social caption"', lines[0]);
    assert(lines[1].startsWith('"landscape.jpg","[missing]","English","') && lines[2].startsWith('"portrait.jpg","[missing]","English","'), lines.slice(1).join("\n"));
    assert(csv.charCodeAt(0) === 0xfeff, "BOM");
    await panel.click('[data-action="copy-all"]');
    await panel.waitForSelector("#toast.show", { timeout: 5000 });
  });

  await scenario("S9", "Stop: queued items are cancelled, the in-flight request finishes and is kept; continue is explicit", async () => {
    await setMode({ geminiDelayMs: 1500 });
    await gallery.goto(`${GALLERY}/many.html?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await panel.click("#tab-batch");
    await panel.waitForSelector('[data-action="run-batch"]', { timeout: 15000 });
    await panel.evaluate(() => { const current = __dti.state.tabs.get(__dti.state.tabId); current.batch.selected.clear(); return __dti.render(); });
    const first4 = await panel.$$eval('input[data-field="selected"]', nodes => nodes.slice(0, 4).map(n => n.value));
    for (const key of first4) await panel.check(`input[data-field="selected"][value=${JSON.stringify(key)}]`);
    assert(/批量生成 4 张\s*40 积分/.test(await panel.textContent('[data-action="run-batch"]')), await panel.textContent('[data-action="run-batch"]'));
    await panel.click('[data-action="run-batch"]');
    await bodyHas(/生成中 · 1 \/ 4/, 60000);
    await panel.click('[data-action="stop"]');
    // The in-flight image finishes and is kept; the rest is cancelled. Wait for the stopped summary itself.
    await bodyHas(/已停止：完成 2 张，取消 2 张/, 60000);
    await bodyHas(/完成 2 张[\s\S]*取消 2 张/, 5000);
    await chipHas(/Pro · 20 积分/);
    await shot("S9-stopped");
    await setMode({});
    await panel.click('[data-action="continue-batch"]');
    await bodyHas(/完成 4 张/, 90000);
    assert((await panel.$$(".result .status")).length === 0, "nothing left cancelled or pending");
    await chipHas(/Pro · 0 积分/);
  });

  await scenario("S10", "Failed row shows its reason, credits refunded, retry is explicit; moderation block is not retryable", async () => {
    await dbQuery(`INSERT INTO credit_grants(id,owner_id,kind,amount,remaining,starts_at) VALUES ($1,$2,'compensation',60,60,now()) ON CONFLICT (id) DO NOTHING`, [`e2e-topup-${suffix}`, `user:${users.pro}`]);
    await dbQuery(`INSERT INTO credit_ledger(grant_id,reference_id,kind,delta) VALUES ($1,$1,'grant',60) ON CONFLICT DO NOTHING`, [`e2e-topup-${suffix}`]);
    await setMode({ gemini: "fail" });
    await gallery.goto(`${GALLERY}/other.html?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await panel.click("#tab-batch");
    await panel.waitForSelector('input[data-field="selected"]', { timeout: 15000 });
    await panel.check('input[data-field="selected"]');
    await panel.evaluate(() => __dti.refreshSession().then(() => __dti.render()));
    await chipHas(/Pro · 60 积分/);
    await panel.click('[data-action="run-batch"]');
    await bodyHas(/失败/, 90000);
    const failed = (await panel.$$eval(".result .status.failed", nodes => nodes.map(n => n.innerText)))[0] ?? "";
    assert(/失败/.test(failed), failed);
    await chipHas(/Pro · 60 积分/);
    assert((await panel.$$(".result [data-action='retry-row']")).length === 1, "retry offered once");
    await shot("S10-row-failed");
    await setMode({});
    await panel.click('[data-action="retry-row"]');
    await bodyHas(/完成 1 张/, 90000);
    await chipHas(/Pro · 50 积分/);
    await setMode({ seeapi: "block" });
    await gallery.goto(`${GALLERY}/cross-cors.html?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await panel.click("#tab-batch");
    await panel.waitForSelector('[data-action="run-batch"]', { timeout: 15000 });
    await panel.click('[data-action="run-batch"]');
    await bodyHas(/审核拦截/, 90000);
    assert((await panel.$$(".result [data-action='retry-row']")).length === 0, "blocked row has no retry");
    await chipHas(/Pro · 50 积分/);
    await shot("S10-row-blocked");
    await setMode({});
  });

  await scenario("S11", "Insufficient balance: single shows the server message after the last credits; batch estimate disables the button", async () => {
    await dbQuery(`UPDATE credit_grants SET remaining=10 WHERE id=$1`, [`e2e-topup-${suffix}`]);
    await panel.evaluate(() => __dti.refreshSession().then(() => __dti.render()));
    await chipHas(/Pro · 10 积分/);
    await gallery.goto(`${GALLERY}/?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await selectFromMenu(`${GALLERY}/images/product.jpg`);
    await panel.waitForSelector('[data-action="generate-single"]', { timeout: 15000 });
    await panel.click('[data-action="generate-single"]');
    await chipHas(/Pro · 0 积分/, 60000);
    await selectFromMenu(`${GALLERY}/images/infographic.jpg`);
    await bodyHas(/infographic\.jpg/, 10000);
    await panel.click('[data-action="generate-single"]');
    await bodyHas(/积分不足/, 20000);
    await shot("S11-insufficient");
    await panel.click("#tab-batch");
    await panel.waitForSelector('button.primary[disabled]', { timeout: 15000 });
    assert(/积分不足/.test(await panel.textContent("button.primary")), await panel.textContent("button.primary"));
  });

  await scenario("S12", "More than 50 images: the first 50 are selected, the rest is reported, selection stays capped", async () => {
    await gallery.goto(`${GALLERY}/many.html?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await panel.click("#tab-batch");
    await bodyHas(/页面图片 · 60/, 15000);
    assert(/超过 50 张/.test(await text()), "cap note");
    assert((await panel.$$eval('input[data-field="selected"]:checked', n => n.length)) === 50, "50 selected");
    await panel.click('[data-action="select-all"]');
    assert((await panel.$$eval('input[data-field="selected"]:checked', n => n.length)) === 50, "still 50 after select-all");
    await shot("S12-too-many");
  });

  await scenario("S13", "Tab isolation: switching tabs shows that tab's own state; navigating clears the old image", async () => {
    await gallery.goto(`${GALLERY}/?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await selectFromMenu(`${GALLERY}/images/landscape.jpg`);
    await bodyHas(/landscape\.jpg/, 10000);
    const other = await browser.newPage();
    await other.goto(`${GALLERY}/other.html?tab=other`); await other.waitForLoadState("networkidle");
    const otherId = await tabIdFor("http://127.0.0.1:8787/other.html*");
    assert(Number.isInteger(otherId), "other tab id");
    await panel.evaluate(tab => { __dti.state.mode = "single"; return __dti.switchTab(tab); }, { id: otherId, url: `${GALLERY}/other.html?tab=other`, title: "other" });
    await bodyHas(/选择一张图片/, 5000);
    await shot("S13-other-tab-empty");
    await panel.evaluate(tab => __dti.switchTab(tab), { id: galleryTabId, url: `${GALLERY}/?tab=gallery`, title: "gallery" });
    await bodyHas(/landscape\.jpg/, 5000);
    await gallery.reload(); await gallery.waitForLoadState("networkidle");
    await bodyHas(/选择一张图片/, 10000);
    await other.close();
  });

  await scenario("S14", "换图: hovering outlines the image, clicking selects it; Esc cancels and sends nothing", async () => {
    const before = requestLog.filter(r => r.url.endsWith("/api/extension/describe")).length;
    await panel.click('[data-action="pick"]');
    await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "attached", timeout: 10000 });
    await gallery.hover('img[src="/images/product.jpg"]');
    await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "visible", timeout: 5000 });
    await gallery.screenshot({ path: path.join(EVIDENCE, "S14-picker-hover.png") });
    await gallery.click('img[src="/images/product.jpg"]');
    await bodyHas(/product\.jpg · 1600 × 1162/, 10000);
    await panel.click('[data-action="pick"]');
    await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "attached", timeout: 10000 });
    await gallery.hover('img[src="/images/portrait.jpg"]');
    await gallery.keyboard.press("Escape");
    await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "detached", timeout: 5000 });
    await sleep(500);
    assert(/product\.jpg/.test(await text()), "selection unchanged after Esc");
    assert(requestLog.filter(r => r.url.endsWith("/api/extension/describe")).length === before, "no generation request after cancel");
    await shot("S14-after-esc");
  });

  await scenario("S21", "DIRECT UPLOAD: PUT to the real R2 host from the extension origin succeeds under the exact host permission; bucket CORS unchanged", async () => {
    const headers = await extHeaders();
    const probe = async () => {
      const image = await readFile(path.join(ROOT, "public/images/editorial/infographic.jpg"));
      const ticket = await (await fetch(`${ORIGIN}/api/extension/upload`, { method: "POST", headers, body: JSON.stringify({ type: "image/jpeg", size: image.length, batch: false }) })).json();
      const res = await fetch(ticket.url, { method: "OPTIONS", headers: { Origin: `chrome-extension://${EXT_ID}`, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type,if-none-match" } });
      return { ticketHost: new URL(ticket.url).host, preflightStatus: res.status, allowOrigin: res.headers.get("access-control-allow-origin") };
    };
    const before = await probe();
    const permissions = await liveSw().then(worker => worker.evaluate(() => chrome.permissions.getAll()));
    const origins = permissions.origins ?? [];
    assert(origins.includes("https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*"), `storage origin granted: ${JSON.stringify(origins)}`);
    assert(!origins.some(o => /<all_urls>|\*\./.test(o)), `no wildcard origins: ${JSON.stringify(origins)}`);
    assert(uploads.length >= 3, `uploads captured ${uploads.length}`);
    const realHost = `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
    for (const upload of uploads) {
      assert(upload.host === realHost && upload.status === 200, `PUT ${upload.host} → ${upload.status}`);
      assert(upload.origin === `chrome-extension://${EXT_ID}`, `Origin header ${upload.origin}`);
      assert(/^image\/jpeg$/.test(upload.contentType ?? "") && upload.ifNoneMatch === "*" && upload.contentLength > 1000, JSON.stringify(upload));
    }
    const after = await probe();
    assert(before.ticketHost === realHost && after.ticketHost === realHost, "tickets point at the real bucket host");
    assert(before.preflightStatus === 403 && after.preflightStatus === 403 && !after.allowOrigin, `bucket CORS must be unchanged: before ${before.preflightStatus}, after ${after.preflightStatus}`);
    await writeFile(path.join(EVIDENCE, "direct-upload.json"), JSON.stringify({ mode: "DIRECT_UPLOAD", chromiumArgs: DIRECT ? "no --host-resolver-rules, no relay, no mock" : "relay", permissions, uploads, bucketPreflight: { before, after } }, null, 2));
  });

  await scenario("S15", "Image fetch failed (cross-origin without CORS) → local file fallback → generation succeeds", async () => {
    await panel.click('[data-action="logout"]');
    await panel.waitForSelector('[data-action="connect"]');
    await setSession(users.basic);
    await connect();
    await gallery.goto(`${GALLERY}/cross-nocors.html?tab=gallery`); await gallery.waitForLoadState("networkidle");
    await panel.click('[data-action="pick"]');
    await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "attached", timeout: 10000 });
    await gallery.mouse.move(5, 5);
    await gallery.hover("img");
    await gallery.waitForSelector('[data-dti-picker="outline"]', { state: "visible", timeout: 5000 });
    await gallery.click("img");
    await bodyHas(/无法读取这张图片/, 15000);
    await shot("S15-fetch-failed");
    await panel.click('[data-action="file"]');
    await panel.setInputFiles("#file-input", path.join(ROOT, "public/images/editorial/product.jpg"));
    await panel.waitForFunction(() => /product\.jpg/.test(document.body.innerText) && !/无法读取/.test(document.body.innerText), null, { timeout: 10000 });
    await panel.click('[data-action="generate-single"]');
    await panel.waitForSelector('textarea[data-field="result"]', { timeout: 60000 });
    await chipHas(/30 积分/);
    await shot("S15-local-file-generated");
  });

  await scenario("S16", "Restricted page (chrome://extensions): the reason is shown; the page is not read", async () => {
    const restricted = await browser.newPage();
    await restricted.goto("chrome://extensions/");
    const siteTabs = await liveSw().then(worker => worker.evaluate(async () => (await chrome.tabs.query({ url: "http://localhost:3000/*" })).map(tab => tab.id)));
    const restrictedId = await liveSw().then(worker => worker.evaluate(async known => (await chrome.tabs.query({})).map(tab => tab.id).find(id => !known.includes(id)), [galleryTabId, ...siteTabs]));
    assert(Number.isInteger(restrictedId), "restricted tab id");
    await panel.evaluate(tab => __dti.switchTab(tab), { id: restrictedId, url: "chrome://extensions/", title: "Extensions" });
    await panel.click("#tab-batch");
    await bodyHas(/此页面无法读取图片/, 10000);
    await panel.evaluate(() => __dti.scanPage());
    assert(!(await panel.locator("#banner").innerText()).includes("网站服务暂时不可用"), "page access errors stay in the scan card");
    await shot("S16-restricted");
    await panel.click("#tab-single");
    assert(!(await panel.locator("#banner").innerText()).includes("网站服务暂时不可用"), "no scan warning in single mode");
    await restricted.close();
    await panel.evaluate(tab => __dti.switchTab(tab), { id: galleryTabId, url: `${GALLERY}/?tab=gallery`, title: "gallery" });
  });

  await scenario("S17", "Idempotency: retrying with the same key replays the stored result; one reservation, one charge", async () => {
    await setMode({});
    const headers = await extHeaders();
    const image = await readFile(path.join(ROOT, "public/images/editorial/infographic.jpg"));
    const ticket = await (await fetch(`${ORIGIN}/api/extension/upload`, { method: "POST", headers, body: JSON.stringify({ type: "image/jpeg", size: image.length, batch: false }) })).json();
    const put = await fetch(ticket.url.replace(/^https:\/\/[^/]+/, `http://127.0.0.1:${r2.port}`), { method: "PUT", headers: { ...ticket.headers, Origin: `chrome-extension://${EXT_ID}` }, body: image });
    assert(put.ok, `PUT ${put.status}`);
    const payload = { uploadToken: ticket.uploadToken, language: "English", batch: false, idempotencyKey: createHash("sha256").update(`e2e-${suffix}`).digest("hex").slice(0, 32) };
    const first = await (await fetch(`${ORIGIN}/api/extension/describe`, { method: "POST", headers, body: JSON.stringify(payload) })).json();
    const before = (await (await fetch(`${ORIGIN}/api/extension/session`, { method: "POST", headers, body: "{}" })).json()).usage.remaining;
    const secondResponse = await fetch(`${ORIGIN}/api/extension/describe`, { method: "POST", headers, body: JSON.stringify(payload) });
    const second = await secondResponse.json();
    assert(/^Alt [0-9a-f]{8}$/.test(first.outputs?.alt ?? ""), `first ${JSON.stringify(first)}`);
    assert(secondResponse.status === 200 && second.replayed === true && second.outputs?.alt === first.outputs.alt, `second ${secondResponse.status} ${JSON.stringify(second)}`);
    const after = (await (await fetch(`${ORIGIN}/api/extension/session`, { method: "POST", headers, body: "{}" })).json()).usage.remaining;
    assert(after === before, `balance ${before} → ${after}`);
    assert((await dbQuery("SELECT count(*)::int AS n FROM usage_reservations WHERE owner_id=$1 AND request_id=$2", [`user:${users.basic}`, payload.idempotencyKey]))[0].n === 1, "one reservation");
  });

  await scenario("S18", "Privacy boundary: only the site API and the storage upload are used; no cookies on API calls; uploaded bytes are the image", async () => {
    const api = requestLog.filter(r => r.url.startsWith(ORIGIN));
    const foreign = api.filter(r => !/\/api\/extension\/|\/api\/auth\/|\/extension\/authorize|\/account\/|\/_next\/|\/api\/usage|\/icon\.svg|\/__nextjs/.test(r.url));
    assert(foreign.length === 0, `unexpected site requests ${JSON.stringify(foreign.map(r => r.url))}`);
    const own = api.filter(r => /\/api\/extension\/(session|estimate|upload|describe|revoke|token)/.test(r.url));
    assert(own.length > 5 && own.every(r => !r.cookie), `extension API requests must not carry cookies (${own.filter(r => r.cookie).length} did)`);
    assert(requestLog.filter(r => r.url.includes("r2.cloudflarestorage.com") && r.method === "PUT").length >= 3, "uploads relayed");
    const originals = new Set(await Promise.all(["landscape.jpg", "portrait.jpg", "product.jpg", "infographic.jpg"].map(async name => sha(await readFile(path.join(ROOT, "public/images/editorial", name))))));
    assert(r2.puts.length >= 3 && r2.puts.every(put => originals.has(sha(put.body))), "every uploaded object is byte-identical to a source image (no page HTML or anything else)");
    assert(requestLog.filter(r => r.url.endsWith("/api/extension/describe")).every(r => r.size < 4096), "describe bodies are small JSON");
  });

  await scenario("S19", "Session expired is shown; logout revokes; old tokens stop working; the website lists the sign-in as revoked", async () => {
    await liveSw().then(worker => worker.evaluate(() => chrome.storage.local.get("auth").then(({ auth }) => chrome.storage.local.set({ auth: { ...auth, expiresAt: Date.now() - 1000, refreshToken: "x".repeat(43) } }))));
    await panel.evaluate(() => __dti.refreshSession().then(() => __dti.render()));
    await bodyHas(/登录已失效/, 15000);
    await shot("S19-session-expired");
    await connect();
    await panel.waitForSelector('[data-action="logout"]');
    const headers = await extHeaders();
    await panel.click('[data-action="logout"]');
    await panel.waitForSelector('[data-action="connect"]');
    assert(!(await liveSw().then(worker => worker.evaluate(() => chrome.storage.local.get("auth")))).auth, "tokens removed from the extension");
    const response = await fetch(`${ORIGIN}/api/extension/session`, { method: "POST", headers, body: "{}" });
    const data = await response.json();
    assert(response.status === 401 && data.code === "SESSION_REVOKED", `${response.status} ${JSON.stringify(data)}`);
    await authorizePage.goto(`${ORIGIN}/account/billing`);
    await authorizePage.waitForFunction(() => /Extension sign-ins/.test(document.body.innerText), null, { timeout: 30000 });
    assert(/Revoked · Chrome extension/.test(await authorizePage.evaluate(() => document.body.innerText)), "website lists the sign-in as revoked");
    await authorizePage.screenshot({ path: path.join(EVIDENCE, "S19-account-billing.png") });
  });

  const chooseUi = async code => { await panel.click("#ui-language"); await panel.waitForSelector("#dropdown-list"); await panel.click(`#dropdown-list [role="option"][data-value="${code}"]`); await panel.waitForSelector("#dropdown-list", { state: "detached" }); };
  await scenario("S20", "Interface-language selector switches the panel between English and Chinese (all eleven languages: languages.mjs); the chosen type and output language are remembered across reloads", async () => {
    // Signed out, the mode tabs are hidden (1.0.4); the connect card carries the UI language.
    await chooseUi("en");
    await bodyHas(/Connect account/, 5000);
    assert(await panel.getAttribute("html", "lang") === "en", "document language follows the panel");
    await shot("S20-english");
    await chooseUi("zh");
    await bodyHas(/连接账户/, 5000);
    assert(await panel.getAttribute("html", "lang") === "zh-Hans", "document language follows the panel");
    await connect();
    await panel.click("#tab-batch");
    await panel.waitForSelector('[data-dropdown="type"]', { timeout: 15000 });
    // The dropdowns are the site-style comboboxes: open the trigger, click the option.
    await panel.click('[data-dropdown="type"]');
    await panel.click('#dropdown-list [role="option"][data-value="short"]');
    await panel.click('[data-dropdown="language"]');
    await panel.click('#dropdown-list [role="option"][data-value="Chinese"]');
    await panel.reload();
    await panel.waitForSelector("#tab-batch", { timeout: 15000 });
    await panel.click("#tab-batch");
    await panel.waitForSelector('[data-dropdown="type"]', { timeout: 15000 });
    assert(await panel.getAttribute('[data-dropdown="type"]', "data-value") === "short" && await panel.getAttribute('[data-dropdown="language"]', "data-value") === "Chinese", "preferences persisted");
    await shot("S20-preferences");
  });
} finally {
  clearTimeout(watchdog);
  clearInterval(keepAlive);
  await browser?.close().catch(() => {});
  for (const { child } of children) { child.kill("SIGTERM"); setTimeout(() => { if (child.exitCode === null) child.kill("SIGKILL"); }, 2000).unref(); }
  await galleryServers.close().catch(() => {});
  await r2.close().catch(() => {});
  await writeFile(path.join(EVIDENCE, "generations.json"), JSON.stringify(generations, null, 2));
  await writeFile(path.join(EVIDENCE, "report.json"), JSON.stringify({ extensionId: EXT_ID, users, mode: DIRECT ? "DIRECT_UPLOAD" : REAL ? "REAL_PROVIDERS" : "STUBBED", results, uploads, requests: requestLog.map(r => `${r.method} ${r.url}`) }, null, 2));
  const passed = results.filter(r => r.ok).length;
  if (passed !== results.length) console.log("--- website server log (tail) ---\n" + serverLog.filter(line => !/^\[stub\]|^$/.test(line)).slice(-40).join("\n"));
  await writeFile(path.join(EVIDENCE, "server.log"), serverLog.join("\n"));
  if (r2.log) await writeFile(path.join(EVIDENCE, "relay.log"), r2.log.join("\n"));
  console.log(`\n${passed}/${results.length} scenarios passed · evidence in ${EVIDENCE}`);
  // Leave now: the dev server's pipes can keep the event loop alive after the children are gone.
  process.exit(passed === results.length ? 0 : 1);
}

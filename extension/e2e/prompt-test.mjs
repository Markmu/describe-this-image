// Real permission-prompt test for the storage host. The harness build leaves the storage host as an
// optional permission (as shipped); the panel calls chrome.permissions.request inside the Generate
// click, so Chrome shows its native prompt, which Playwright cannot click. This script waits for the
// grant while the prompt is accepted with `orca computer`, then records the upload.
//   node extension/e2e/prompt-test.mjs      (expects the local site on :3000 with REAL providers,
//                                            the gallery on :8787 and the DB fixtures; see run.mjs)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { tmpdir } from "node:os";
import { mintSessionCookie } from "./session.mjs";
import { startGallery } from "./gallery.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EXT_ID = "hdihappfehblojnnenpbeieniclbkjag";
const ORIGIN = "http://localhost:3000";
const GALLERY = "http://127.0.0.1:8787";
const EVIDENCE = process.env.EVIDENCE_DIR ?? path.join(tmpdir(), "dti-evidence", `prompt-${new Date().toISOString().replace(/[:.]/g, "-")}`);
const { chromium } = await import(process.env.PW_PATH ?? "/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs");
const CHROME_PATH = process.env.CHROME_PATH ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const log = message => console.log(`[prompt-test ${new Date().toISOString().slice(11, 19)}] ${message}`);

const env = Object.fromEntries((await readFile(path.join(ROOT, ".env.local"), "utf8")).split("\n").map(line => line.match(/^\s*([A-Z_][A-Z0-9_]*)=(.*)$/)).filter(Boolean).map(([, key, value]) => [key, value.trim().replace(/^["']|["']$/g, "")]));
await mkdir(EVIDENCE, { recursive: true });
const userId = `google:e2e-prompt-${Date.now().toString(36)}`;
const galleryServers = await startGallery();
const uploads = [];
let browser;
try {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["--env-file=.env.local", "--import", "tsx", "extension/e2e/setup-db.mts", `prompt-${Date.now().toString(36)}`], { cwd: ROOT, env: { ...process.env } });
  // The DB fixture script creates e2e-basic-<suffix>; reuse that id instead of the one above.
  const suffixUserId = userId.replace("e2e-prompt-", "e2e-basic-");
  execFileSync(process.execPath, [path.join(ROOT, "extension/scripts/build-local.mjs"), "--site", ORIGIN, "--test-origins", `${GALLERY}/*`], { cwd: ROOT, stdio: "inherit" });
  browser = await chromium.launchPersistentContext(path.join(EVIDENCE, "profile"), {
    executablePath: CHROME_PATH, headless: false, viewport: { width: 1280, height: 900 }, locale: "zh-CN",
    args: [`--disable-extensions-except=${ROOT}extension/.local`, `--load-extension=${ROOT}extension/.local`, "--no-first-run", "--no-default-browser-check", "--lang=zh-CN"],
  });
  const sw = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 20000 });
  const manifest = await sw.evaluate(() => ({ optionalHost: chrome.runtime.getManifest().optional_host_permissions, host: chrome.runtime.getManifest().host_permissions ?? null }));
  log(`manifest host_permissions=${JSON.stringify(manifest.host)} optional_host_permissions=${JSON.stringify(manifest.optionalHost)}`);
  if (!manifest.optionalHost.includes("https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*") || manifest.host?.some(o => o.includes("r2.cloudflarestorage.com"))) throw new Error("storage host must be optional only in this build");
  const before = await sw.evaluate(() => chrome.permissions.getAll());
  browser.on("response", async response => {
    const request = response.request();
    if (!request.url().includes("r2.cloudflarestorage.com") || request.method() !== "PUT") return;
    const headers = await request.allHeaders().catch(() => ({}));
    uploads.push({ host: new URL(request.url()).host, status: response.status(), origin: headers.origin ?? null, contentLength: Number(headers["content-length"] ?? 0), contentType: headers["content-type"] ?? null, at: new Date().toISOString() });
    log(`PUT ${new URL(request.url()).pathname} → ${response.status()} (origin ${headers.origin})`);
  });
  await browser.addCookies([await mintSessionCookie(env.AUTH_SECRET, suffixUserId, { name: "E2E Basic" })]);
  const gallery = await browser.newPage();
  await gallery.goto(`${GALLERY}/?tab=gallery`); await gallery.waitForLoadState("networkidle");
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: "http://127.0.0.1:8787/*" }))[0]?.id);
  const panel = await browser.newPage();
  await panel.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=${tabId}`);
  await panel.waitForSelector('[data-action="connect"]', { timeout: 20000 });
  const opened = browser.waitForEvent("page");
  await Promise.race([panel.click('[data-action="connect"]'), sleep(5000)]);
  const authorize = await opened;
  await authorize.waitForURL(/\/extension\/authorize\?client=/, { timeout: 20000 });
  await authorize.waitForSelector("text=Authorize extension", { timeout: 30000 });
  await authorize.click("text=Authorize extension");
  await authorize.waitForSelector("text=Extension connected", { timeout: 30000 });
  await panel.waitForSelector('[data-action="logout"]', { timeout: 20000 });
  log("logged in; selecting the landscape image");
  await sw.evaluate(async id => { await chrome.storage.session.set({ [`selection:${id}`]: { kind: "image", srcUrl: "http://127.0.0.1:8787/images/landscape.jpg", at: Date.now() } }); await chrome.runtime.sendMessage({ type: "dti:selection", tabId: id }); }, tabId);
  await panel.waitForFunction(() => /landscape\.jpg · 1600 × 1068/.test(document.body.innerText), null, { timeout: 10000 });
  await panel.bringToFront();
  const grantedBefore = await sw.evaluate(() => chrome.permissions.contains({ origins: ["https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*"] }));
  log(`storage permission before Generate: ${grantedBefore}; clicking Generate (the native prompt should appear now)`);
  const clickedAt = Date.now();
  await Promise.race([panel.click('[data-action="generate-single"]'), sleep(8000).then(() => log("click still pending (prompt open)"))]);
  let grantedAt = null;
  for (let i = 0; i < 240; i++) {
    const granted = await sw.evaluate(() => chrome.permissions.contains({ origins: ["https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*"] })).catch(() => false);
    if (granted) { grantedAt = Date.now(); break; }
    await sleep(1000);
  }
  if (!grantedAt) throw new Error("storage permission was not granted within 240 s");
  log(`storage permission granted after ${Math.round((grantedAt - clickedAt) / 1000)} s; waiting for the result`);
  await panel.waitForSelector('textarea[data-field="result"]', { timeout: 120000 });
  const result = await panel.inputValue('textarea[data-field="result"]');
  const chip = await panel.evaluate(() => document.getElementById("account").innerText);
  await panel.screenshot({ path: path.join(EVIDENCE, "prompt-test-result.png"), fullPage: true });
  const permissions = await sw.evaluate(() => chrome.permissions.getAll());
  const report = { build: "storage host optional (as shipped), no relay/mock/resolver", manifest, permissionsBefore: before.origins, permissionsAfter: permissions.origins,
    grantedAfterMs: grantedAt - clickedAt, uploads, result: result.slice(0, 200), balanceChip: chip, evidence: EVIDENCE };
  await writeFile(path.join(EVIDENCE, "prompt-test.json"), JSON.stringify(report, null, 2));
  log(`RESULT ${result.slice(0, 80)}… · ${chip} · uploads ${JSON.stringify(uploads)}`);
  log(`evidence: ${EVIDENCE}`);
} finally {
  await browser?.close().catch(() => {});
  await galleryServers.close();
}

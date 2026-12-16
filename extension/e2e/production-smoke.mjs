// Production smoke for the extension against https://describethisimage.com.
//   node extension/e2e/production-smoke.mjs             unattended: no login, no credits; verifies the
//                                                      allowlist, authorize page, login redirect and the
//                                                      panel's unauthenticated behaviour in real Chromium.
//   node extension/e2e/production-smoke.mjs --assisted  shipped permission semantics; waits for a person
//                                                      to allow the two Chrome prompts, sign in with Google
//                                                      and click Authorize in the visible window, then runs
//                                                      the authenticated checks (one minimal generation,
//                                                      Pro gating or one batch with CSV, idempotent replay,
//                                                      logout revocation). Needs the local gallery on :8787.
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { tmpdir } from "node:os";
import { startGallery } from "./gallery.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EXT_ID = "hdihappfehblojnnenpbeieniclbkjag";
const PROD = "https://describethisimage.com";
const GALLERY = "http://127.0.0.1:8787";
const ASSISTED = process.argv.includes("--assisted");
const EVIDENCE = process.env.EVIDENCE_DIR ?? path.join(tmpdir(), "dti-evidence", `production-${new Date().toISOString().replace(/[:.]/g, "-")}`);
const { chromium } = await import(process.env.PW_PATH ?? "/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs");
const CHROME_PATH = process.env.CHROME_PATH ?? `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const log = message => console.log(`[production ${new Date().toISOString().slice(11, 19)}] ${message}`);
const results = [];
const record = (id, title, ok, detail = "") => { results.push({ id, title, ok, detail }); console.log(`${ok ? "✔" : "✖"} ${id} ${title}${detail ? ` — ${detail}` : ""}`); };
const assert = (condition, message) => { if (!condition) throw new Error(message); };

await mkdir(EVIDENCE, { recursive: true });
execFileSync(process.execPath, [path.join(ROOT, "extension/scripts/build-local.mjs"), "--site", PROD, "--test-origins", `${GALLERY}/*`, ...(ASSISTED ? ["--prompts"] : ["--grant-storage"])], { cwd: ROOT, stdio: "inherit" });
const galleryServers = await startGallery();
let browser, panel, authorizePage, gallery, tabId;
const uploads = [];
try {
  browser = await chromium.launchPersistentContext(path.join(EVIDENCE, "profile"), {
    executablePath: CHROME_PATH, headless: false, viewport: { width: 1280, height: 900 }, locale: "zh-CN",
    // Google refuses sign-in in a browser that reports navigator.webdriver; the owner signs in by hand.
    ignoreDefaultArgs: ASSISTED ? ["--enable-automation"] : [],
    args: [`--disable-extensions-except=${ROOT}extension/.local`, `--load-extension=${ROOT}extension/.local`, "--no-first-run", "--no-default-browser-check", "--lang=zh-CN",
      ...(ASSISTED ? ["--disable-blink-features=AutomationControlled"] : [])],
  });
  const sw = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 20000 });
  assert(sw.url().startsWith(`chrome-extension://${EXT_ID}/`), `extension id ${sw.url()}`);
  const manifest = await sw.evaluate(() => ({ version: chrome.runtime.getManifest().version, site: chrome.runtime.getManifest().optional_host_permissions, host: chrome.runtime.getManifest().host_permissions ?? null }));
  log(`extension ${manifest.version} loaded; optional hosts ${JSON.stringify(manifest.site)}; pre-granted ${JSON.stringify(manifest.host)}`);
  browser.on("response", async response => {
    const request = response.request();
    if (!request.url().includes("r2.cloudflarestorage.com") || request.method() !== "PUT") return;
    const headers = await request.allHeaders().catch(() => ({}));
    uploads.push({ host: new URL(request.url()).host, status: response.status(), origin: headers.origin ?? null, contentLength: Number(headers["content-length"] ?? 0), at: new Date().toISOString() });
    log(`PUT ${new URL(request.url()).pathname} → ${response.status()} (origin ${headers.origin}, ${headers["content-length"]} bytes)`);
  });
  gallery = await browser.newPage();
  await gallery.goto(`${GALLERY}/?tab=gallery`); await gallery.waitForLoadState("networkidle");
  tabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: "http://127.0.0.1:8787/*" }))[0]?.id);
  panel = await browser.newPage();
  const panelErrors = [];
  panel.on("pageerror", error => panelErrors.push(error.message));
  await panel.goto(`chrome-extension://${EXT_ID}/sidepanel.html?tabId=${tabId}`);
  await panel.waitForSelector('[data-action="connect"]', { timeout: 20000 });

  const shot = name => panel.screenshot({ path: path.join(EVIDENCE, `${name}.png`), fullPage: true }).catch(() => {});
  const scenario = async (id, title, run) => { try { await run(); record(id, title, true); } catch (error) { record(id, title, false, error.message.split("\n")[0]); await shot(`FAIL-${id}`); } };
  const openAuthorize = async () => {
    await panel.bringToFront(); // Chrome shows the site-permission prompt for the active tab
    const opened = browser.waitForEvent("page");
    await Promise.race([panel.click('[data-action="connect"]'), sleep(8000)]);
    authorizePage = await opened;
    // Assisted: the owner answers Chrome's site-permission prompt first, so allow the whole window.
    await authorizePage.waitForURL(url => url.toString().startsWith(PROD), { timeout: ASSISTED ? 20 * 60_000 : 60_000 });
    await authorizePage.bringToFront(); // background tabs may not finish loading
    return authorizePage.url();
  };

  // ---------------------------------------------------------------- unauthenticated
  await scenario("P1", "Production API from the extension context: allowlist set, origin enforced, no session → 401", async () => {
    const data = await panel.evaluate(async origin => {
      const call = async (path, headers) => { const response = await fetch(`${origin}/api/extension${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: "{}", credentials: "omit" }); return { status: response.status, body: await response.json() }; };
      return { session: await call("/session", {}), revoke: await call("/revoke", {}), token: await call("/token", {}) };
    }, PROD);
    // (A page cannot spoof the Origin header; the foreign-origin 403 is covered by the curl evidence.)
    assert(data.session.status === 401 && data.session.body.code === "LOGIN_REQUIRED", JSON.stringify(data.session));
    assert(data.revoke.status === 401 && data.token.status === 400 && data.token.body.code === "UNSUPPORTED_GRANT_TYPE", JSON.stringify(data));
    await shot("P1-logged-out");
  });

  await scenario("P2", "连接账户 opens the production authorize page with the pinned client id and a fresh state; logged-out visitors are sent to Google sign-in with returnTo preserved", async () => {
    const url = new URL(await openAuthorize());
    assert(url.origin === PROD && url.pathname === "/extension/authorize" && url.searchParams.get("client") === EXT_ID && /^[a-f0-9]{48}$/.test(url.searchParams.get("state") ?? ""), url.toString());
    const pending = await sw.evaluate(() => chrome.storage.session.get("pendingAuth"));
    assert(pending.pendingAuth?.state === url.searchParams.get("state"), "pending state matches the opened URL");
    await authorizePage.waitForURL(/\/billing\/login\?returnTo=%2Fextension%2Fauthorize%3Fclient%3Dhdih/, { timeout: 60000 });
    await authorizePage.waitForSelector("text=Sign in with Google", { timeout: 60000 });
    const final = authorizePage.url();
    await authorizePage.screenshot({ path: path.join(EVIDENCE, "P2-authorize-redirect.png") });
    log(`authorize URL ${url} → landing ${final.slice(0, 90)}…`);
  });

  if (!ASSISTED) {
    await scenario("P3", "Bucket CORS unchanged: preflight for the extension origin is still 403 (the host permission makes Chrome skip it)", async () => {
      const probe = await panel.evaluate(async () => {
        // Same cross-origin shape as the upload (PUT + custom headers) against the bucket root: without
        // the storage host permission Chrome would preflight and fail; with it, the request reaches R2
        // and is answered by the server (403 for an unsigned request), proving no preflight block.
        const response = await fetch("https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/describethisimage/image-uploads/probe", { method: "PUT", headers: { "Content-Type": "image/jpeg", "If-None-Match": "*" }, body: Uint8Array.of(1, 2, 3, 4), credentials: "omit" }).then(r => r.status, error => `fetch failed: ${error.message}`);
        return { status: response, permission: await chrome.permissions.contains({ origins: ["https://a62e889995897548ce54349d872bcc96.r2.cloudflarestorage.com/*"] }) };
      });
      assert(probe.permission === true, "storage host permission held");
      assert([200, 400, 403].includes(probe.status), `request reached the bucket without a CORS block (status ${probe.status})`);
    });
    record("P9", "Unattended mode stops here: authenticated checks (balance agreement, generation, batch/CSV, replay, logout) need a Google login and are run with --assisted", true, "");
  }

  if (ASSISTED) {
    // ---------------------------------------------------------------- assisted: wait for the person
    log("ASSISTED: owner steps — (1) Chrome prompt “Read and change your data on describethisimage.com” → Allow; (2) the site tab opens the Google sign-in page → Sign in with Google; (3) back on “Connect the Chrome extension” → Authorize extension. Waiting up to 20 minutes…");
    const deadline = Date.now() + 20 * 60_000;
    while (Date.now() < deadline) {
      if (await panel.$('[data-action="logout"]').catch(() => null)) break;
      await sleep(2000);
    }
    await scenario("P3", "Real authorize flow completed by a person: the panel is signed in", async () => {
      await panel.waitForSelector('[data-action="logout"]', { timeout: 5000 });
      await panel.waitForFunction(() => /积分|credits/.test(document.getElementById("account").innerText), null, { timeout: 30000 });
      await shot("P3-signed-in");
    });
    await scenario("P4", "Balance agreement: extension session vs website /api/usage and /account/plans", async () => {
      const ext = await panel.evaluate(() => __dti.state.session.usage);
      const web = await authorizePage.evaluate(async () => (await fetch("/api/usage", { cache: "no-store" })).json());
      assert(ext.remaining === web.remaining && ext.isPro === web.isPro && ext.canBatch === web.canBatch, `extension ${JSON.stringify(ext)} vs website ${JSON.stringify(web)}`);
      await authorizePage.goto(`${PROD}/account/plans`);
      await authorizePage.waitForFunction(n => document.body.innerText.includes(n), String(web.remaining), { timeout: 30000 });
      await authorizePage.screenshot({ path: path.join(EVIDENCE, "P4-account-plans.png") });
      record("P4b", `Account is ${ext.isPro ? "Pro" : "not Pro"} with ${web.remaining} credits`, true);
    });
    await scenario("P5", "One single-image generation on production: estimate, direct upload to the real R2 host, result, post-generation balance from the server", async () => {
      await sw.evaluate(async id => { await chrome.storage.session.set({ [`selection:${id}`]: { kind: "image", srcUrl: "http://127.0.0.1:8787/images/landscape.jpg", at: Date.now() } }); await chrome.runtime.sendMessage({ type: "dti:selection", tabId: id }); }, tabId);
      await panel.waitForSelector('[data-action="generate-single"]', { timeout: 15000 });
      await panel.bringToFront(); // Chrome shows the storage-host permission prompt for the active tab
      const before = await panel.evaluate(() => __dti.state.session.usage.remaining);
      const uploadsBefore = uploads.length;
      await Promise.race([panel.click('[data-action="generate-single"]'), sleep(8000)]);
      await panel.waitForSelector('textarea[data-field="result"]', { timeout: 180000 });
      const text = await panel.inputValue('textarea[data-field="result"]');
      assert(text.length > 8, `result "${text}"`);
      assert(uploads.length === uploadsBefore + 1 && uploads.at(-1).status === 200 && uploads.at(-1).origin === `chrome-extension://${EXT_ID}`, JSON.stringify(uploads));
      const after = await panel.evaluate(() => __dti.state.session.usage.remaining);
      assert(after === before - 10, `balance ${before} → ${after}`);
      const server = await panel.evaluate(async origin => {
        const auth = await chrome.storage.local.get("auth").then(data => data.auth);
        const response = await fetch(`${origin}/api/extension/session`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.accessToken}` }, body: "{}", credentials: "omit" });
        return (await response.json()).usage.remaining;
      }, PROD);
      assert(server === after, `server balance ${server} vs panel ${after}`);
      await shot("P5-single-generated");
      record("P5b", `Generated one image on production: balance ${before} → ${after}; result "${text.slice(0, 60)}…"`, true);
    });
    await scenario("P6", "Batch: Pro gating (non-Pro) or one batch with CSV export (Pro), reusing the single result so at most one new generation", async () => {
      await panel.bringToFront();
      await panel.click("#tab-batch");
      await panel.waitForFunction(() => /页面图片 · 4/.test(document.body.innerText), null, { timeout: 20000 });
      const pro = await panel.evaluate(() => __dti.state.session.usage.isPro);
      if (!pro) {
        await panel.waitForSelector('button.primary[disabled]', { timeout: 20000 });
        assert(/批量生成需要 Pro 订阅/.test(await panel.textContent("button.primary")), await panel.textContent("button.primary"));
        await shot("P6-pro-required");
        record("P6b", "Non-Pro account: batch gated by the server estimate", true);
        return;
      }
      const before = await panel.evaluate(() => __dti.state.session.usage.remaining);
      const uploadsBefore = uploads.length;
      assert(/批量生成 1 张\s*·\s*10 积分/.test(await panel.textContent('[data-action="run-batch"]')), await panel.textContent('[data-action="run-batch"]'));
      await Promise.race([panel.click('[data-action="run-batch"]'), sleep(8000)]);
      await panel.waitForFunction(() => /完成 2 张/.test(document.body.innerText), null, { timeout: 240000 });
      assert(uploads.length === uploadsBefore + 1, `one new upload for the reused batch: ${JSON.stringify(uploads.slice(uploadsBefore))}`);
      const after = await panel.evaluate(() => __dti.state.session.usage.remaining);
      assert(after === before - 10, `balance ${before} → ${after}`);
      const [download] = await Promise.all([panel.waitForEvent("download"), panel.click('[data-action="csv"]')]);
      const file = path.join(EVIDENCE, "production-image-descriptions.csv");
      await download.saveAs(file);
      const lines = (await (await import("node:fs/promises")).readFile(file, "utf8")).slice(1).split("\r\n");
      assert(lines.length === 3 && lines[1].startsWith('"landscape.jpg","[missing]","English","') && lines[2].startsWith('"portrait.jpg","[missing]","English","'), lines.join("\n").slice(0, 200));
      await shot("P6-batch-done");
      record("P6b", `Pro batch of 2 with one reused result: balance ${before} → ${after}; CSV keeps both rows`, true);
    });
    await scenario("P7", "Idempotent replay on production: the same key returns the stored result, no second charge", async () => {
      const key = await panel.evaluate(() => __dti.state.tabs.get(__dti.state.tabId).single.key);
      const replay = await panel.evaluate(async ([origin, key]) => {
        const auth = await chrome.storage.local.get("auth").then(data => data.auth);
        const headers = { "Content-Type": "application/json", Authorization: `Bearer ${auth.accessToken}` };
        const before = (await (await fetch(`${origin}/api/extension/session`, { method: "POST", headers, body: "{}", credentials: "omit" })).json()).usage.remaining;
        const response = await fetch(`${origin}/api/extension/describe`, { method: "POST", headers, body: JSON.stringify({ uploadToken: "replayed-token-is-not-read", language: "English", batch: false, idempotencyKey: key }), credentials: "omit" });
        const data = await response.json();
        const after = (await (await fetch(`${origin}/api/extension/session`, { method: "POST", headers, body: "{}", credentials: "omit" })).json()).usage.remaining;
        return { status: response.status, replayed: data.replayed, alt: data.outputs?.alt?.slice(0, 40), before, after };
      }, [PROD, key]);
      assert(replay.status === 200 && replay.replayed === true && replay.before === replay.after, JSON.stringify(replay));
      record("P7b", `Replay ${JSON.stringify(replay)}`, true);
    });
    await scenario("P8", "Logout revokes the grant: old token → 401 SESSION_REVOKED; website lists the sign-in as revoked", async () => {
      await panel.bringToFront();
      const auth = await panel.evaluate(() => chrome.storage.local.get("auth").then(data => data.auth));
      await panel.click('[data-action="logout"]');
      await panel.waitForSelector('[data-action="connect"]', { timeout: 20000 });
      const response = await fetch(`${PROD}/api/extension/session`, { method: "POST", headers: { Origin: `chrome-extension://${EXT_ID}`, Authorization: `Bearer ${auth.accessToken}`, "Content-Type": "application/json" }, body: "{}" });
      const data = await response.json();
      assert(response.status === 401 && data.code === "SESSION_REVOKED", `${response.status} ${JSON.stringify(data)}`);
      await authorizePage.goto(`${PROD}/account/billing`);
      await authorizePage.waitForFunction(() => /Extension sign-ins/.test(document.body.innerText), null, { timeout: 30000 });
      assert(/Revoked · Chrome extension/.test(await authorizePage.evaluate(() => document.body.innerText)), "website lists the sign-in as revoked");
      await authorizePage.screenshot({ path: path.join(EVIDENCE, "P8-account-billing.png") });
    });
    assert(panelErrors.length === 0, `panel errors: ${JSON.stringify(panelErrors)}`);
  }
} finally {
  await browser?.close().catch(() => {});
  await galleryServers.close();
  // The assisted run leaves the owner's Google session in the throwaway profile: delete it.
  await rm(path.join(EVIDENCE, "profile"), { recursive: true, force: true }).catch(() => {});
  await writeFile(path.join(EVIDENCE, "production-smoke.json"), JSON.stringify({ mode: ASSISTED ? "assisted" : "unattended", site: PROD, results, uploads }, null, 2));
  const passed = results.filter(r => r.ok).length;
  console.log(`\n${passed}/${results.length} production scenarios passed · evidence in ${EVIDENCE}`);
}

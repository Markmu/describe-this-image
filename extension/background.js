// Service worker: context menus, per-tab selection mailbox, tab isolation, and the
// externally_connectable authorization hand-over from the website.
import { CONFIG } from "./config.js";
import { exchangeCode } from "./lib/api.js";

const MENU_IMAGE = "dti-describe-image";
const MENU_SCAN = "dti-scan-page";
const PENDING_AUTH_TTL_MS = 10 * 60_000;

function setupMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_IMAGE, title: chrome.i18n.getMessage("contextMenuTitle"), contexts: ["image"] });
    chrome.contextMenus.create({ id: MENU_SCAN, title: chrome.i18n.getMessage("contextMenuScan"), contexts: ["page"] });
  });
}
chrome.runtime.onInstalled.addListener(setupMenus);
chrome.runtime.onStartup.addListener(setupMenus);
setupMenus();

// The toolbar click grants activeTab. Open without toggling an existing panel closed.
chrome.sidePanel?.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
chrome.action.onClicked.addListener(tab => {
  if (!tab.id) return;
  void openPanel(tab.id);
  notify({ type: "dti:toolbar", tabId: tab.id });
});

async function openPanel(tabId) {
  try { await chrome.sidePanel.open({ tabId }); } catch { /* requires a user gesture; the toolbar still opens the panel */ }
}

function notify(message) {
  try { chrome.runtime.sendMessage(message, () => void chrome.runtime.lastError); } catch { /* no panel open */ }
}

const selectionKey = tabId => `selection:${tabId}`;
const stateKey = tabId => `state:${tabId}`;

// State is keyed by tab and cleared on every navigation, so an image chosen on one page
// can never appear on another page in the same tab or in another tab.
async function clearTab(tabId) {
  await chrome.storage.session.remove([selectionKey(tabId), stateKey(tabId)]);
  notify({ type: "dti:tab-cleared", tabId });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading" || (changeInfo.url && changeInfo.url !== changeInfo.previousUrl)) clearTab(tabId);
});
chrome.tabs.onRemoved.addListener(tabId => { clearTab(tabId); });

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id || (info.menuItemId !== MENU_IMAGE && info.menuItemId !== MENU_SCAN)) return;
  const payload = info.menuItemId === MENU_IMAGE
    ? { kind: "image", srcUrl: info.srcUrl, pageUrl: info.pageUrl ?? null, at: Date.now() }
    : { kind: "scan", at: Date.now() };
  // Open inside the gesture. The session mailbox covers cold starts and open panels.
  void openPanel(tab.id);
  await chrome.storage.session.set({ [selectionKey(tab.id)]: payload });
});

// Picker results from content scripts are relayed through session storage so the panel
// receives them whether or not it is open at that moment.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "dti:pick-result" && sender.tab?.id != null) {
    chrome.storage.session.set({ [selectionKey(sender.tab.id)]: { kind: "picked", result: message.result, at: Date.now() } })
      .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
  return false;
});

// The website's /extension/authorize page delivers the one-time code here. Only the exact
// site origin may message this extension (externally_connectable), and the state must match
// the request the side panel started. The code is exchanged immediately; the browser session
// cookie is never seen by the extension.
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  (async () => {
    const origin = sender.origin ?? (sender.url ? new URL(sender.url).origin : "");
    if (origin !== CONFIG.SITE_ORIGIN || message?.type !== "dti:authorize" || typeof message.code !== "string") return { ok: false, error: "rejected" };
    const pending = (await chrome.storage.session.get("pendingAuth")).pendingAuth;
    if (!pending || pending.state !== message.state || Date.now() - pending.at > PENDING_AUTH_TTL_MS) return { ok: false, error: "state" };
    try {
      await exchangeCode(message.code);
      await chrome.storage.session.remove(["pendingAuth", "pendingCode"]);
      return { ok: true };
    } catch {
      // Keep the code briefly so the panel can finish the exchange after a transient failure.
      await chrome.storage.session.set({ pendingCode: { code: message.code, at: Date.now(), state: message.state } });
      return { ok: false, error: "exchange" };
    }
  })().then(sendResponse, () => sendResponse({ ok: false, error: "error" }));
  return true;
});

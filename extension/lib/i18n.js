// Interface languages: the website's 11 locales (src/lib/i18n/routes.ts). The panel ships all of them and renders
// entirely offline. The interface language (the language of these strings) and the output language (the language of
// generated results, see lib/languages.js) are two different choices and never affect each other.
import en from "./locales/en.js";
import zh from "./locales/zh.js";
import zhTw from "./locales/zh-tw.js";
import es from "./locales/es.js";
import fr from "./locales/fr.js";
import de from "./locales/de.js";
import ja from "./locales/ja.js";
import ko from "./locales/ko.js";
import pt from "./locales/pt.js";
import it from "./locales/it.js";
import ru from "./locales/ru.js";

export const MESSAGES = Object.freeze({ en, zh, "zh-tw": zhTw, es, fr, de, ja, ko, pt, it, ru });

/** Every interface language with its native name and BCP 47 tag (`tag` goes into lang="" attributes). */
export const UI_LANGUAGES = Object.freeze([
  { code: "en", name: "English", tag: "en" },
  { code: "zh", name: "简体中文", tag: "zh-Hans" },
  { code: "zh-tw", name: "繁體中文", tag: "zh-Hant" },
  { code: "es", name: "Español", tag: "es" },
  { code: "fr", name: "Français", tag: "fr" },
  { code: "de", name: "Deutsch", tag: "de" },
  { code: "ja", name: "日本語", tag: "ja" },
  { code: "ko", name: "한국어", tag: "ko" },
  { code: "pt", name: "Português", tag: "pt" },
  { code: "it", name: "Italiano", tag: "it" },
  { code: "ru", name: "Русский", tag: "ru" },
]);
const byCode = new Map(UI_LANGUAGES.map(language => [language.code, language]));
const TRADITIONAL_CHINESE = new Set(["tw", "hk", "mo", "hant"]);

export const isUiLanguage = code => byCode.has(code);
export const uiLanguageTag = code => byCode.get(code)?.tag ?? "en";

/** The browser's interface language (what Chrome's own menus are shown in). */
export function browserLanguage() {
  try {
    if (typeof chrome !== "undefined" && chrome.i18n?.getUILanguage) return chrome.i18n.getUILanguage();
  } catch { /* fall through */ }
  return typeof navigator === "undefined" ? "" : navigator.language;
}

/**
 * First-use detection from a BCP 47 tag (normally the browser UI language):
 * zh-CN / zh-Hans → zh; zh-TW / zh-HK / zh-Hant → zh-tw; pt-BR / pt-PT → pt; otherwise an exact match, then the
 * primary language alone, then English.
 */
export function detectUiLanguage(tag) {
  const raw = String(tag ?? "").trim().toLowerCase().replace(/_/g, "-");
  if (!raw) return "en";
  const [primary, ...subtags] = raw.split("-");
  if (primary === "zh") return subtags.some(subtag => TRADITIONAL_CHINESE.has(subtag)) ? "zh-tw" : "zh";
  if (byCode.has(raw)) return raw;
  return byCode.has(primary) ? primary : "en";
}

/**
 * A stored interface-language preference: a valid language code, or a tag that maps to one (legacy values such as
 * "zh-CN" or "pt-BR" keep working). Anything else is null so the caller falls back to detection.
 */
export function normalizeUiLanguage(value) {
  if (byCode.has(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const primary = value.trim().toLowerCase().replace(/_/g, "-").split("-")[0];
  return primary === "zh" || byCode.has(primary) ? detectUiLanguage(value) : null;
}

/** CLDR-style plural form for a count: Russian needs one/few/many, the other languages one/other. */
export function pluralForm(language, count) {
  const n = typeof count === "number" ? count : Number(String(count ?? "").trim());
  if (language !== "ru") return n === 1 ? "one" : "other";
  if (!Number.isFinite(n) || n !== Math.floor(n)) return "other";
  const abs = Math.abs(n), mod10 = abs % 10, mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return "one";
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return "few";
  return "many";
}

/** Base key of a plural variant ("credits_one" → "credits"); keys without a plural suffix are returned unchanged. */
export const baseKey = key => key.replace(/_(one|few|many|other)$/, "");

/** `t(key, params)`: params replace `{name}` placeholders; `n` also selects the plural form. Falls back to English, then to the key. */
export function translate(language) {
  const table = MESSAGES[language] ?? MESSAGES.en;
  return (key, params = {}) => {
    const form = pluralForm(language, params.n);
    const text = table[`${key}_${form}`] ?? table[key] ?? MESSAGES.en[`${key}_${form}`] ?? MESSAGES.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ""));
  };
}

/** The two context-menu titles in an interface language (used by the service worker, which has no panel). */
export function contextMenuTitles(language) {
  const t = translate(language);
  return { image: t("contextMenuTitle"), scan: t("contextMenuScan") };
}

/**
 * Text for a failure as the UI shows it. Failures the extension knows (by kind or code) are worded in the current
 * interface language at display time, so an error stored in one language reads correctly after a switch; a message
 * from the server is shown as sent.
 */
export function errorText(error, t) {
  if (!error) return t("serviceUnavailable");
  if (error.fetch) return t(error.fetch === "too-large" ? "imageTooLarge" : error.fetch === "type" ? "imageType" : "imageFetchFailed");
  if (error.kind === "aborted") return t("cancelled");
  if (error.kind === "auth") return t("sessionExpired");
  if (error.kind === "permission") return t("permissionDenied");
  if (error.kind === "pro") return t("needPro");
  if (error.kind === "balance") return t("insufficient");
  if (error.kind === "blocked") return t("blockedRow");
  if (error.kind === "rate") return t("rateLimited");
  if (error.kind === "in-progress") return t("inProgress");
  switch (error.code) {
    case "NETWORK": case "TIMEOUT": return t("networkError");
    case "RATE_LIMITED": return t("rateLimited");
    case "REQUEST_IN_PROGRESS": return t("inProgress");
    case "IMAGE_UPLOAD_FAILED": case "STORAGE_URL_REJECTED": return t("uploadFailed");
    case "INVALID_CODE": return t("invalidCode");
    case "EXTENSION_NOT_CONFIGURED": return t("serviceUnavailable");
  }
  if (error.kind === "ambiguous") return t("unknownResult");
  // A 5xx from the website (the server refunds before answering) or a failed request: the same retry advice in every language.
  if (error.status >= 500 || error.code === "REQUEST_FAILED") return t("serviceUnavailable");
  return error.message || t("serviceUnavailable");
}

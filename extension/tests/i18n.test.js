import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { UI_LANGUAGES, MESSAGES, detectUiLanguage, normalizeUiLanguage, pluralForm, baseKey, translate, errorText, contextMenuTitles, uiLanguageTag, isUiLanguage } from "../lib/i18n.js";
import { LANGUAGES } from "../lib/languages.js";
import { placeMenu, MENU_UI_MIN_WIDTH } from "../lib/menu.js";

const LOCALES = new URL("../_locales/", import.meta.url);
const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
const baseKeys = table => Object.keys(table).filter(key => baseKey(key) === key).sort();

test("eleven interface languages, the website's locales, each with a native name and tag; output languages stay at 11", () => {
  assert.deepEqual(UI_LANGUAGES.map(language => language.code), ["en", "zh", "zh-tw", "es", "fr", "de", "ja", "ko", "pt", "it", "ru"]);
  assert.deepEqual(UI_LANGUAGES.map(language => language.name), ["English", "简体中文", "繁體中文", "Español", "Français", "Deutsch", "日本語", "한국어", "Português", "Italiano", "Русский"]);
  for (const language of UI_LANGUAGES) {
    assert.ok(MESSAGES[language.code], `messages for ${language.code}`);
    assert.equal(uiLanguageTag(language.code), language.tag);
    assert.ok(isUiLanguage(language.code));
  }
  assert.equal(uiLanguageTag("zh"), "zh-Hans", "Simplified and Traditional Chinese get their own tags for font selection");
  assert.equal(uiLanguageTag("zh-tw"), "zh-Hant");
  assert.equal(LANGUAGES.length, 11, "output languages are a separate list and are untouched");
  assert.deepEqual(LANGUAGES.map(language => language.tag).slice(0, 3), ["en", "zh-Hans", "zh-Hant"]);
});

test("every language has exactly the keys of the English table, with matching placeholders and no empty strings", () => {
  const english = baseKeys(MESSAGES.en);
  assert.ok(english.length > 100, `${english.length} keys`);
  for (const [code, table] of Object.entries(MESSAGES)) {
    assert.deepEqual(baseKeys(table), english, `${code}: same base keys as English`);
    for (const [key, value] of Object.entries(table)) {
      assert.equal(typeof value, "string", `${code}.${key} is a string`);
      assert.ok(value.trim().length > 0, `${code}.${key} is not empty`);
      assert.ok(table[baseKey(key)] !== undefined, `${code}.${key} has a base key`);
      assert.deepEqual(placeholders(value), placeholders(MESSAGES.en[baseKey(key)]), `${code}.${key}: placeholders as in English`);
      assert.ok(!/\s{2,}/.test(value), `${code}.${key}: no double spaces`);
    }
  }
  // Plural variants only exist where the language has them, and never without the base key.
  for (const code of ["zh", "zh-tw", "ja", "ko"]) assert.ok(!Object.keys(MESSAGES[code]).some(key => key !== baseKey(key)), `${code} has no plural variants`);
});

test("the tables are translated, not copies: non-English strings differ from English (and Traditional from Simplified)", () => {
  for (const [code, table] of Object.entries(MESSAGES)) {
    if (code === "en") continue;
    const differing = Object.keys(table).filter(key => table[key] !== MESSAGES.en[key]).length;
    assert.ok(differing / Object.keys(table).length > 0.85, `${code}: ${differing} strings differ from English`);
  }
  const differing = Object.keys(MESSAGES["zh-tw"]).filter(key => MESSAGES["zh-tw"][key] !== MESSAGES.zh[key]).length;
  assert.ok(differing / Object.keys(MESSAGES["zh-tw"]).length > 0.5, `zh-tw vs zh: ${differing} strings differ`);
  assert.equal(MESSAGES.zh.connectTitle, "连接账户", "existing Simplified Chinese wording is kept");
  assert.equal(MESSAGES["zh-tw"].connectTitle, "連結帳戶");
  assert.equal(MESSAGES.es.typeAlt, "Texto alternativo");
  assert.equal(MESSAGES["pt"].typeAlt, "Texto alternativo");
  assert.equal(MESSAGES.ru.typeAlt, "Альтернативный текст");
});

test("first-use detection from the browser UI language: Chinese variants, Portuguese, exact match, primary tag, English", () => {
  const cases = [
    ["zh-CN", "zh"], ["zh-Hans", "zh"], ["zh-Hans-CN", "zh"], ["zh", "zh"], ["zh-SG", "zh"], ["zh_CN", "zh"],
    ["zh-TW", "zh-tw"], ["zh-HK", "zh-tw"], ["zh-MO", "zh-tw"], ["zh-Hant", "zh-tw"], ["zh-Hant-TW", "zh-tw"], ["zh_TW", "zh-tw"],
    ["pt-BR", "pt"], ["pt-PT", "pt"], ["pt", "pt"],
    ["en", "en"], ["en-US", "en"], ["en-GB", "en"],
    ["es", "es"], ["es-MX", "es"], ["fr-CA", "fr"], ["de-DE", "de"], ["ja", "ja"], ["ja-JP", "ja"], ["ko-KR", "ko"], ["it", "it"], ["ru", "ru"],
    ["sv-SE", "en"], ["tr", "en"], ["", "en"], [undefined, "en"], [null, "en"],
  ];
  for (const [tag, expected] of cases) assert.equal(detectUiLanguage(tag), expected, String(tag));
});

test("a saved interface-language preference keeps legacy values working and rejects anything unusable", () => {
  assert.equal(normalizeUiLanguage("zh"), "zh", "1.0.5 stored zh");
  assert.equal(normalizeUiLanguage("en"), "en", "1.0.5 stored en");
  assert.equal(normalizeUiLanguage("de"), "de");
  assert.equal(normalizeUiLanguage("zh-tw"), "zh-tw");
  assert.equal(normalizeUiLanguage("zh-CN"), "zh", "a tag is mapped");
  assert.equal(normalizeUiLanguage("zh-TW"), "zh-tw");
  assert.equal(normalizeUiLanguage("pt-BR"), "pt");
  assert.equal(normalizeUiLanguage("en-US"), "en");
  for (const invalid of ["xx-YY", "klingon", "", "  ", null, undefined, 0, {}, true]) assert.equal(normalizeUiLanguage(invalid), null, `invalid: ${JSON.stringify(invalid)}`);
});

test("plural forms: one/other in English, one/few/many in Russian, none needed in the CJK languages", () => {
  assert.deepEqual([1, 2, 0, 11, 1.5, "", "x", NaN].map(n => pluralForm("en", n)), ["one", "other", "other", "other", "other", "other", "other", "other"]);
  assert.deepEqual([1, 21, 101, 2, 3, 4, 22, 5, 11, 12, 14, 25, 1.5].map(n => pluralForm("ru", n)), ["one", "one", "one", "few", "few", "few", "few", "many", "many", "many", "many", "many", "other"]);
  assert.equal(pluralForm("zh", 1), "one", "the form is computed for every language; CJK tables simply have no variants");
  assert.equal(translate("zh")("credits", { n: 1 }), "1 积分", "so the base key is used");
  assert.equal(baseKey("credits_one"), "credits");
  assert.equal(baseKey("generateBatch_few"), "generateBatch");
  assert.equal(baseKey("typeAlt"), "typeAlt");
});

test("translate() picks the plural form, replaces placeholders, falls back to English and never leaves a brace behind", () => {
  const en = translate("en");
  assert.equal(en("credits", { n: 1 }), "1 credit");
  assert.equal(en("credits", { n: 60 }), "60 credits");
  assert.equal(en("creditsSuffix", { n: "" }).trim(), "credits");
  const ru = translate("ru");
  assert.deepEqual([1, 2, 5, 21, 22, 25].map(n => ru("credits", { n })), ["1 балл", "2 балла", "5 баллов", "21 балл", "22 балла", "25 баллов"]);
  assert.equal(ru("generateBatch", { n: 3 }), "Обработать 3 изображения");
  assert.equal(ru("generateBatch", { n: 5 }), "Обработать 5 изображений");
  assert.equal(translate("de")("generate", { type: "Alternativtext" }), "Alternativtext erstellen");
  assert.equal(translate("fr")("generate", { type: "Légende" }), "Générer : Légende");
  assert.equal(translate("ja")("generate", { type: "キャプション" }), "キャプションを生成");
  assert.equal(translate("zh")("generate", { type: "替代文本 · ALT" }), "生成替代文本 · ALT");
  for (const language of Object.keys(MESSAGES)) {
    const t = translate(language);
    for (const key of baseKeys(MESSAGES.en)) {
      const text = t(key, { n: 2, done: 1, total: 3, a: 0, b: 1, c: 2, max: 50, host: "example.com", lang: "English", menu: "Menu", type: "Type", name: "Name" });
      assert.ok(text && !/\{\w+\}/.test(text), `${language}.${key}: ${text}`);
      assert.notEqual(text, key, `${language}.${key} resolves`);
    }
  }
  assert.equal(translate("xx")("credits", { n: 2 }), "2 credits", "an unknown language falls back to English");
  assert.equal(translate("en")("missingKey"), "missingKey");
});

test("error text is worded in the active language from the failure's kind or code; server messages pass through", () => {
  const de = translate("de");
  const cases = [
    [{ kind: "auth", message: "Not signed in." }, "sessionExpired"],
    [{ kind: "permission", code: "EXTENSION_ORIGIN_REJECTED", message: "x" }, "permissionDenied"],
    [{ kind: "balance", code: "QUOTA_EXCEEDED", message: "Insufficient credits" }, "insufficient"],
    [{ kind: "blocked", code: "CONTENT_BLOCKED", message: "Choose another image." }, "blockedRow"],
    [{ kind: "rate", code: "RATE_LIMITED" }, "rateLimited"],
    [{ kind: "in-progress", code: "REQUEST_IN_PROGRESS" }, "inProgress"],
    [{ kind: "ambiguous", code: "NETWORK", message: "Network request failed." }, "networkError"],
    [{ kind: "ambiguous", code: "TIMEOUT" }, "networkError"],
    [{ kind: "ambiguous" }, "unknownResult"],
    [{ kind: "failed", code: "IMAGE_UPLOAD_FAILED" }, "uploadFailed"],
    [{ kind: "failed", code: "STORAGE_URL_REJECTED" }, "uploadFailed"],
    [{ kind: "failed", code: "INVALID_CODE", message: "Invalid code" }, "invalidCode"],
    [{ kind: "failed", code: "EXTENSION_NOT_CONFIGURED" }, "serviceUnavailable"],
    [{ kind: "aborted", message: "Cancelled" }, "cancelled"],
    [{ kind: "failed", status: 503, message: "Image description failed. Please try again." }, "serviceUnavailable"],
    [{ kind: "failed", status: 409, code: "REQUEST_FAILED", message: "x" }, "serviceUnavailable"],
    [{ fetch: "too-large" }, "imageTooLarge"], [{ fetch: "type" }, "imageType"], [{ fetch: "fetch" }, "imageFetchFailed"],
    [null, "serviceUnavailable"], [undefined, "serviceUnavailable"],
  ];
  for (const [error, key] of cases) assert.equal(errorText(error, de), MESSAGES.de[key], JSON.stringify(error));
  assert.equal(errorText({ kind: "failed", code: "SOMETHING_ELSE", message: "Server said so." }, de), "Server said so.", "unknown server messages are shown as sent");
  assert.equal(errorText({}, de), MESSAGES.de.serviceUnavailable);
});

test("context-menu titles and the picker tip exist in every language (the service worker and the panel share them)", () => {
  for (const { code } of UI_LANGUAGES) {
    const titles = contextMenuTitles(code);
    assert.equal(titles.image, MESSAGES[code].contextMenuTitle);
    assert.equal(titles.scan, MESSAGES[code].contextMenuScan);
    assert.ok(/Esc|Échap/.test(MESSAGES[code].pickTip), `${code}: the picker tip names the Escape key`);
  }
  assert.deepEqual(contextMenuTitles("zh"), { image: "描述这张图片", scan: "检测此页图片" });
});

test("manifest _locales cover all eleven languages with a name and description; nothing else is left to Chrome's locale", () => {
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.default_locale, "en");
  assert.equal(manifest.name, "__MSG_extName__");
  assert.equal(manifest.description, "__MSG_extDescription__");
  const english = JSON.parse(readFileSync(new URL("en/messages.json", LOCALES), "utf8"));
  const folders = { en: "en", zh: "zh_CN", "zh-tw": "zh_TW", es: "es", fr: "fr", de: "de", ja: "ja", ko: "ko", pt: "pt", it: "it", ru: "ru" };
  assert.deepEqual(readdirSync(LOCALES).sort(), Object.values(folders).sort());
  for (const folder of Object.values(folders)) {
    const messages = JSON.parse(readFileSync(new URL(`${folder}/messages.json`, LOCALES), "utf8"));
    assert.deepEqual(Object.keys(messages).sort(), ["extDescription", "extName"], folder);
    assert.equal(messages.extName.message, "Describe This Image");
    assert.ok(messages.extDescription.message.length > 40, `${folder}: description`);
    if (folder !== "en") assert.notEqual(messages.extDescription.message, english.extDescription.message, `${folder}: description translated`);
    assert.ok(!/contextMenu|pickTip/.test(JSON.stringify(messages)), `${folder}: context menus and picker tip come from the bundled tables`);
  }
  assert.equal(manifest.version, "1.0.7");
});

test("no interface language carries a Pro gate for batches (1.0.7): batches need sign-in and credits only", () => {
  // The wording that told a signed-in account to buy Pro before batching is gone from every table, and no
  // failure kind or code can select such wording again.
  for (const [code, table] of Object.entries(MESSAGES)) {
    assert.equal(Object.hasOwn(table, "needPro"), false, `${code}: needPro removed`);
    assert.equal(Object.hasOwn(table, "viewPlans"), false, `${code}: viewPlans removed`);
    const batchStrings = Object.entries(table).filter(([, value]) => /batch|Batch|lote|lot|バッチ|일괄|парт|批次|批量|Charge|Warteschlange|coda|fila|очередь|대기열|キュー|queue|佇列|队列/i.test(value));
    for (const [key, value] of batchStrings) assert.ok(!/\bPro\b|Pro[版の計订訂閲]|\(Pro\)/.test(value), `${code}.${key}: batch wording still names Pro: ${value}`);
  }
  // "Pro" survives only as the plan label next to the balance, never as a requirement.
  for (const [code, table] of Object.entries(MESSAGES)) {
    const proKeys = Object.keys(table).filter(key => /\bPro\b/.test(table[key]));
    assert.ok(proKeys.every(key => /^proCredits/.test(key)), `${code}: Pro appears only in proCredits (${proKeys})`);
  }
  assert.equal(errorText({ kind: "pro", code: "PRO_REQUIRED", message: "legacy" }, translate("en")), "legacy", "a legacy Pro failure is never re-worded as a Pro requirement");
});

test("the panel has no browser-locale strings left: the chip is static markup and every string comes from the bundled tables", () => {
  const html = readFileSync(new URL("../sidepanel.html", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../sidepanel.js", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../background.js", import.meta.url), "utf8");
  assert.match(html, /<html lang="en">/);
  assert.match(html, /id="ui-language"[^>]*data-dropdown="ui"[^>]*role="combobox"[^>]*aria-haspopup="listbox"/);
  assert.match(html, /<span lang="en">English<\/span>/);
  assert.doesNotMatch(html, /toggle-ui|中文|zh-CN/);
  assert.doesNotMatch(panel, /chrome\.i18n|toggle-ui|toggleUi/);
  assert.doesNotMatch(worker, /chrome\.i18n\.getMessage/);
  assert.match(panel, /documentElement\.lang = current\.tag/);
});

test("the interface-language menu is wide enough for the longest native name and opens upward from the footer chip", () => {
  const viewport = { width: 320, height: 720 };
  // The chip sits near the bottom of the footer: about 40 px below it, some 600 px above.
  const chip = { left: 16, right: 16 + 104, top: 646, bottom: 680, width: 104 };
  const placed = placeMenu({ trigger: chip, viewport, align: "start", menuHeight: 452, minWidth: MENU_UI_MIN_WIDTH });
  assert.equal(placed.above, true, "opens upward when there is no room below");
  assert.equal(placed.top, null);
  assert.equal(placed.bottom, 720 - 646 + 6);
  assert.equal(placed.width, MENU_UI_MIN_WIDTH);
  assert.equal(placed.left, 16);
  assert.ok(placed.maxHeight >= 440, `full list visible in a 720 px panel: ${placed.maxHeight}`);
  // In a short panel the same menu is capped and scrolls, and never leaves the viewport.
  const short = placeMenu({ trigger: { ...chip, top: 206, bottom: 240 }, viewport: { width: 320, height: 280 }, align: "start", menuHeight: 452, minWidth: MENU_UI_MIN_WIDTH });
  assert.equal(short.above, true);
  assert.equal(short.maxHeight, 206 - 6 - 8, "capped to the room above the chip");
  assert.ok(280 - short.bottom - short.maxHeight >= 0, "the menu stays inside the viewport");
});

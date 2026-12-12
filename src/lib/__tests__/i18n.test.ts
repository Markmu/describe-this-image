import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES } from "../image-input";
import { messages } from "../i18n/messages";
import { locales, translations, paths, tools, localizedPath, resolvePage, languageUrls } from "../i18n/routes";

test("translated routes round trip, preserve English and omit untranslated pages", () => {
  const origin = "https://describethisimage.com";
  for (const path of paths) {
    const links = languageUrls(path, origin)!;
    assert.equal(links["x-default"], new URL(path, origin).href);
    assert.equal(links.en, links["x-default"]);
    assert.equal(Object.keys(links).length, translations.length + 2);
    for (const lang of translations) {
      const route = localizedPath(lang, path);
      assert.deepEqual(resolvePage(route), {lang,path});
      assert.equal(links[locales[lang].tag], origin + route);
    }
  }
  assert.equal(languageUrls("/blog", origin), undefined);
  for (const url of ["/en", "/zh/blog", "/api", "/ru/account", "/xyz"]) assert.equal(resolvePage(url), null);
});

test("each translated tool has text, examples, guidance and a valid output language", async () => {
  for (const lang of translations) {
    const dict = await messages(lang);
    assert.ok(LANGUAGES.includes(locales[lang].output));
    for (const task of Object.values(tools)) {
      for (const field of [dict.content, dict.titles, dict.example, dict.tips]) assert.ok(field[task].trim());
    }
    assert.ok(Object.values(dict.ui).every(value => value.trim()));
  }
});

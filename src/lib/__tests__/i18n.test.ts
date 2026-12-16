import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES } from "../image-input";
import { messages } from "../i18n/messages";
import {
  locales,
  translations,
  paths,
  tools,
  localizedPath,
  resolvePage,
  languageUrls,
} from "../i18n/routes";

test("translated routes round trip, preserve English and omit untranslated pages", () => {
  const origin = "https://describethisimage.com";
  for (const path of paths) {
    const links = languageUrls(path, origin)!;
    assert.equal(links["x-default"], new URL(path, origin).href);
    assert.equal(links.en, links["x-default"]);
    assert.equal(Object.keys(links).length, translations.length + 2);
    for (const lang of translations) {
      const route = localizedPath(lang, path);
      assert.deepEqual(resolvePage(route), { lang, path });
      assert.equal(links[locales[lang].tag], origin + route);
    }
  }
  assert.equal(languageUrls("/admin", origin), undefined);
  for (const url of ["/en", "/zh/missing", "/api", "/ru/account", "/xyz"])
    assert.equal(resolvePage(url), null);
});

test("each translated tool has text, examples, guidance and a valid output language", async () => {
  for (const lang of translations) {
    const dict = await messages(lang);
    assert.ok(LANGUAGES.includes(locales[lang].output));
    for (const task of Object.values(tools)) {
      for (const field of [dict.content, dict.titles, dict.example, dict.tips])
        assert.ok(field[task].trim());
    }
    assert.ok(Object.values(dict.ui).every((value) => value.trim()));
  }
});

import { library } from "../i18n/library";
import { articles } from "../../app/(public)/blog/articles";
import { publicPages } from "../public-pages";
import sitemap from "../../app/sitemap";
import { accountReturnPath } from "../account/navigation";

test("all published pages have one canonical sitemap entry per language", async () => {
  const expected = [
    ...Object.keys(publicPages),
    ...articles.map((a) => "/blog/" + a.slug),
  ];
  assert.deepEqual(new Set(paths), new Set(expected));
  const urls = sitemap().map((entry) => entry.url);
  assert.equal(
    new Set(urls).size,
    expected.length * Object.keys(locales).length,
  );
  assert.ok(urls.every((url) => !url.endsWith("/")));
  const reference = await library("zh");
  for (const lang of translations) {
    const dict = await library(lang);
    assert.equal(
      accountReturnPath("/" + lang + "/pricing"),
      "/" + lang + "/pricing",
    );
    for (const path of paths) {
      const entry = dict[path];
      assert.ok(entry.title && entry.description && entry.blocks.length);
      assert.ok(
        entry.blocks.every(
          (block) => block.text.trim() && !block.text.includes("▁"),
        ),
      );
      assert.deepEqual(
        entry.blocks.map((b) => b.kind),
        reference[path].blocks.map((b) => b.kind),
      );
    }
  }
  assert.equal(accountReturnPath("//other.example/pricing"), "/pricing");
});

test("localized guides preserve English section counts and the four example outputs", async () => {
  const headings = {
    "/": 4,
    "/alt-text-generator": 6,
    "/image-caption-generator": 7,
    "/describe-this-image-in-detail": 5,
    "/image-to-prompt": 6,
    "/extract-text-from-image": 6,
    "/chat-with-image": 6,
  } as const;
  for (const lang of translations) {
    const pages = await library(lang);
    for (const [path, count] of Object.entries(headings)) {
      const entry = pages[path as keyof typeof headings];
      assert.equal(entry.blocks.filter((b) => b.kind === "h2").length, count);
    }
    for (const i of [13, 15, 17, 19])
      assert.equal(pages["/"].blocks[i].kind, "dd");
    for (const a of articles)
      assert.equal(
        pages[("/blog/" + a.slug) as keyof typeof pages].blocks.filter(
          (b) => b.kind === "h2",
        ).length,
        a.sections.length,
      );
  }
});

test("every localized privacy page carries the Chrome extension section", async () => {
  // Only reviewed translations publish the full section; the others show a note and
  // links to the English and Simplified Chinese versions. Extend this list only
  // together with a reviewed translation.
  const translated = ["zh"];
  for (const lang of translations) {
    const entry = (await library(lang))["/privacy"];
    const extension = entry.extension;
    assert.ok(extension, `${lang}: missing extension section`);
    assert.ok(extension.heading.trim(), `${lang}: missing heading`);
    assert.ok(extension.paragraphs.length, `${lang}: no paragraphs`);
    assert.ok(
      extension.paragraphs.every(
        (text) => text.trim() && !text.includes("▁"),
      ),
      `${lang}: empty or broken paragraph`,
    );
    assert.equal(extension.translated, translated.includes(lang), `${lang}: release scope`);
    // "Privacy questions" stays the last heading, so the extension section is inserted before it.
    assert.equal(entry.blocks.filter((b) => b.kind === "h2").length, 8, `${lang}: section count`);
  }
});

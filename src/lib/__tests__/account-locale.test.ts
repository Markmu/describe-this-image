import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { accountLoginUrl, accountReturnPath, accountSections, resolveAccount } from "../account/navigation";
import { accountText } from "../account/text";
import { translations } from "../i18n/routes";
import { SAMPLE_IMAGES } from "../../data/samples";

test("localized account links preserve the section on sign-in and reject unknown return paths", () => {
  for (const lang of translations) {
    for (const section of accountSections) {
      const path = `/account/${lang}/${section}`;
      assert.deepEqual(resolveAccount(path), { lang, section });
      assert.equal(accountReturnPath(path), path);
      const login = new URL(accountLoginUrl(path), "https://example.org");
      assert.equal(login.pathname, `/account/${lang}/login`);
      assert.equal(login.searchParams.get("returnTo"), path);
    }
  }
  for (const path of [
    "/account/xx/history",
    "/account/zh/login",
    "/account/de/plans?next=/",
    "//account/es/billing",
    "/account/zh/../admin",
  ])
    assert.equal(accountReturnPath(path), "/pricing");
  assert.equal(accountLoginUrl("/account/history"), "/billing/login?returnTo=%2Faccount%2Fhistory");
});

test("all locales cover account navigation, dynamic ledger entries and image samples", () => {
  let keys: string[] | undefined;
  for (const lang of translations) {
    const strings = JSON.parse(
      readFileSync(new URL(`../i18n/account/${lang}.json`, import.meta.url), "utf8"),
    );
    keys ??= Object.keys(strings).sort();
    assert.deepEqual(Object.keys(strings).sort(), keys);
    assert.ok(Object.values(strings).every((value) => typeof value === "string" && value.trim()));
    const { t, href, detail } = accountText({ lang, strings });
    for (const key of [
      "Description history",
      "Plans and credits",
      "Manage billing",
      "Daily free credits",
      "Welcome credits",
      "Credit purchase",
      "No active subscription",
      "Output language",
      "Sign out",
      ...SAMPLE_IMAGES.filter((s) => s.id !== "landscape").flatMap((s) => Object.values(s.outputs)),
    ]) {
      assert.notEqual(t(key), key, `${lang}: ${key}`);
    }
    assert.equal(href("/account/history"), `/account/${lang}/history`);
    assert.equal(href("/pricing"), `/${lang}/pricing`);
    assert.equal(detail("2 images · Completed"), t("Images") + " · 2 · " + t("Completed"));
  }
});

import { localizedPath, locales, type Locale } from "../i18n/routes";
import { accountDate, accountNumber, accountMoney } from "./format";

export type AccountCopy = { lang: Locale; strings: Record<string, string> };
export const english: AccountCopy = { lang: "en", strings: {} };

export function accountText({ lang, strings }: AccountCopy = english) {
  const t = (key: string) => strings[key] ?? key;
  const locale = lang === "en" ? "en-US" : locales[lang].tag;
  const href = (path: "/" | "/pricing" | `/account/${string}`) =>
    path.startsWith("/account/")
      ? path.replace("/account/", lang === "en" ? "/account/" : "/account/" + lang + "/")
      : localizedPath(lang, path === "/" ? "/" : "/pricing");
  const detail = (value: string) => {
    const match = value.match(/^(\d+) images? · (.+)$/);
    return match && lang !== "en" ? t("Images") + " · " + match[1] + " · " + t(match[2]) : t(value);
  };
  const language = (value: string) => {
    if (lang === "en") return value;
    const match = Object.values(locales).find((item) => item.output === value);
    return match
      ? (new Intl.DisplayNames([locale], { type: "language" }).of(match.tag) ?? match.name)
      : t(value);
  };
  return {
    lang,
    t,
    href,
    detail,
    language,
    accountDate: (value: string) => accountDate(value, locale),
    accountNumber: (value: number) => accountNumber(value, locale),
    accountMoney: (cents: number, currency = "USD") => accountMoney(cents, currency, locale),
  };
}

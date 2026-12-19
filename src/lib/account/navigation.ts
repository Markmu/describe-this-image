import { translations } from "../i18n/routes";
import { isExtensionAuthorizePath } from "../extension/navigation";
export function accountReturnPath(value?: string | null) {
  if (value && value.length <= 512 && isExtensionAuthorizePath(value)) return value;
  if (value && translations.some((lang) => value === "/" + lang + "/pricing")) return value;
  return value && (resolveAccount(value) || value === "/admin") ? value : "/pricing";
}

export function accountLoginUrl(path: string) {
  const safe = accountReturnPath(path);
  const lang = resolveAccount(safe)?.lang ?? translations.find((code) => safe === "/" + code + "/pricing");
  const login = lang && lang !== "en" ? "/account/" + lang + "/login" : "/billing/login";
  return login + "?returnTo=" + encodeURIComponent(safe);
}

export const accountSections = ["history", "plans", "billing"] as const;
export type AccountSection = (typeof accountSections)[number];
export function resolveAccount(path: string) {
  const match = /^\/account\/(?:([a-z-]+)\/)?(history|plans|billing)$/.exec(path);
  if (!match) return null;
  const lang = match[1] ? translations.find((code) => code === match[1]) : "en";
  return lang ? ({ lang, section: match[2] as AccountSection } as const) : null;
}

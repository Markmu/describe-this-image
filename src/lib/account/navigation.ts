import { translations } from "../i18n/routes";
export function accountReturnPath(value?: string | null) {
  if (value && translations.some(lang => value === "/" + lang + "/pricing")) return value;
  return value === "/account/plans" || value === "/account/billing" || value === "/account/history" || value === "/admin" ? value : "/pricing";
}

export function accountLoginUrl(path: string) {
  return `/billing/login?returnTo=${encodeURIComponent(accountReturnPath(path))}`;
}

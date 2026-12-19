"use client";
import { locales, localizedPath, translations, type Locale, type LocalPath } from "@/lib/i18n/routes";

export function SiteLanguage({
  lang,
  path,
  section,
  label = "Site language",
}: {
  lang: Locale;
  path: LocalPath;
  section?: import("@/lib/account/navigation").AccountSection;
  label?: string;
}) {
  return (
    <details
      className="site-language"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label={label + " · " + locales[lang].name}>{locales[lang].name} ▾</summary>
      <div>
        {(["en", ...translations] as const).map((code) => (
          <a
            key={code}
            lang={locales[code].tag}
            hrefLang={locales[code].tag}
            aria-current={lang === code ? "page" : undefined}
            href={
              section ? "/account/" + (code === "en" ? "" : code + "/") + section : localizedPath(code, path)
            }
          >
            {locales[code].name}
          </a>
        ))}
      </div>
    </details>
  );
}

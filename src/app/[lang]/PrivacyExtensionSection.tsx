import Link from "next/link";
import { locales } from "@/lib/i18n/routes";
import type { PrivacyExtension } from "@/lib/i18n/library";

/**
 * The Chrome extension section of the localized privacy pages. It uses the same anchor id as the
 * English page (/privacy#chrome-extension). Every current language carries the full text; a language
 * marked `translated: false` would fall back to a short note with links to the English and Simplified
 * Chinese versions instead.
 */
export function PrivacyExtensionSection({ data }: { data: PrivacyExtension }) {
  return (
    <section id="chrome-extension">
      <h2>{data.heading}</h2>
      {data.paragraphs.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
      {!data.translated && (
        <p className="flex flex-wrap gap-4 underline">
          <Link href="/privacy#chrome-extension" lang={locales.en.tag}>
            {locales.en.name}
          </Link>
          <Link href="/zh/privacy#chrome-extension" lang={locales.zh.tag}>
            {locales.zh.name}
          </Link>
        </p>
      )}
    </section>
  );
}

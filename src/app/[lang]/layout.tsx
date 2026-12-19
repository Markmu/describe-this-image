import { AccountLocale } from "@/components/account/AccountLocale";
import { publicCopy } from "@/lib/i18n/account";
import { messages } from "@/lib/i18n/messages";
import { notFound } from "next/navigation";
import { PublicDocument } from "@/components/PublicDocument";
import { locales, translations } from "@/lib/i18n/routes";
export { siteMetadata as metadata } from "@/components/SiteDocument";

export function generateStaticParams() {
  return translations.map((lang) => ({ lang }));
}

export default async function Layout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  const code = translations.find((key) => key === lang);
  if (!code) notFound();
  return (
    <PublicDocument skip={(await messages(code)).ui.skip} lang={locales[code].tag}>
      <AccountLocale copy={await publicCopy(code)}>{children}</AccountLocale>
    </PublicDocument>
  );
}

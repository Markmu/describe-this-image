import { SiteDocument } from "@/components/SiteDocument";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AccountLocale } from "@/components/account/AccountLocale";
import { accountCopy, accountLanguage } from "@/lib/i18n/account";
import { labels } from "@/lib/i18n/labels";
import { layoutText } from "@/lib/i18n/layout";
import { messages } from "@/lib/i18n/messages";
import { locales, translations } from "@/lib/i18n/routes";
import "@/app/(private)/account/account.css";

export const metadata = { robots: { index: false, follow: false } };
export function generateStaticParams() {
  return translations.map((lang) => ({ lang }));
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const lang = accountLanguage((await params).lang);
  const [{ titles, ui }, dictionary] = await Promise.all([messages(lang), accountCopy(lang)]);
  const copy = { lang, titles, ui, t: labels(lang), text: layoutText(lang) };
  return (
    <SiteDocument lang={locales[lang].tag} skip={ui.skip}>
      <AccountLocale copy={dictionary}>
        <Navbar copy={copy} />
        <main id="main-content" className="account-page">
          {children}
        </main>
        <Footer copy={copy} />
      </AccountLocale>
    </SiteDocument>
  );
}

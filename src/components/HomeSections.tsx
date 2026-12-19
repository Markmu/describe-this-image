import type { ReactNode } from "react";
import type { LayoutCopy } from "@/lib/i18n/layout";
import { locales, localizedPath, translations, type Locale } from "@/lib/i18n/routes";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  STARTER_PRICE,
  STARTER_CREDITS,
  STARTER_IMAGES,
  PRO_YEAR_PRICE,
  PRO_YEAR_MONTHLY_CREDITS,
  PRO_YEAR_MONTHLY_IMAGES,
  PRO_MONTH_PRICE,
  PRO_MONTH_CREDITS,
  PRO_MONTH_IMAGES,
} from "@/lib/plans";

export function HomeMethod({
  title,
  guide,
  lang = "en",
  children,
}: {
  title: ReactNode;
  guide: string;
  lang?: Locale;
  children: ReactNode;
}) {
  return (
    <section className="reading-method" aria-labelledby="method-title">
      <div className="method-side" data-enter>
        <h2 id="method-title">{title}</h2>
        <Link href={localizedPath(lang, "/how-to-use")}>
          {guide} <ArrowUpRight size={20} />
        </Link>
      </div>
      <div className="method-copy">{children}</div>
    </section>
  );
}

export function HomeClosing({
  questions,
  faqTitle,
  starter = "Starter Pack",
  copy,
}: {
  questions: string[][];
  faqTitle?: string;
  starter?: string;
  copy?: LayoutCopy;
}) {
  const lang = copy?.lang ?? "en";
  const languages = (["en", ...translations] as Locale[]).filter((code) => code !== lang);
  return (
    <>
      <section className="reading-plans" aria-labelledby="plans-title">
        <div className="plan-paper">
          <h2 id="plans-title" data-enter>
            {copy?.t.pricing ?? (
              <>
                A little.
                <br />
                Or a lot.
              </>
            )}
          </h2>
          <p data-enter>
            {copy?.ui.offer ?? (
              <>
                Start with three free images.
                <br />
                Make room for the next thousand.
              </>
            )}
          </p>
          <Link href={localizedPath(lang, "/pricing")} data-enter className="design-text-link">
            {copy?.t.choose ?? "Compare every plan"} <ArrowUpRight size={22} />
          </Link>
        </div>
        <div className="plan-ink" data-enter>
          <div className="plan-annual">
            <p className="plan-price" data-enter>
              {PRO_YEAR_PRICE}
              <span>{copy?.t.year ?? "/ year"}</span>
            </p>
            <p>
              {copy ? (
                <>
                  Pro · {PRO_YEAR_MONTHLY_IMAGES} {copy.t.images} · {PRO_YEAR_MONTHLY_CREDITS}{" "}
                  {copy.ui.credits} {copy.t.perMonth}
                </>
              ) : (
                <>
                  Pro Annual · {PRO_YEAR_MONTHLY_IMAGES} image descriptions each month.
                  <br />
                  {PRO_YEAR_MONTHLY_CREDITS.toLocaleString("en-US")} credits/month for images and batches
                  alike.
                </>
              )}
            </p>
            <Link href={localizedPath(lang, "/pricing")} className="design-button">
              {copy ? "Pro · " + copy.t.year : "Explore Pro"} <ArrowUpRight size={20} />
            </Link>
          </div>
          <div className="plan-alternatives" data-enter>
            {copy ? (
              <>
                <p>
                  <strong>
                    {starter} · {copy.t.once}
                  </strong>
                  <br />
                  {STARTER_IMAGES} {copy.t.images} · {STARTER_CREDITS} {copy.ui.credits} · {STARTER_PRICE}
                </p>
                <p>
                  <strong>Pro · {copy.t.month}</strong>
                  <br />
                  {PRO_MONTH_IMAGES} {copy.t.images} · {PRO_MONTH_CREDITS} {copy.ui.credits} ·{" "}
                  {PRO_MONTH_PRICE}
                </p>
              </>
            ) : (
              <>
                <p>
                  <strong>Just getting started?</strong>
                  <br />
                  {STARTER_IMAGES} image descriptions · {STARTER_CREDITS.toLocaleString("en-US")} credits.{" "}
                  {STARTER_PRICE} once. No expiry.
                </p>
                <p>
                  <strong>Prefer monthly?</strong>
                  <br />
                  Pro at {PRO_MONTH_PRICE} per month.
                  <br />
                  {PRO_MONTH_IMAGES} image descriptions · {PRO_MONTH_CREDITS.toLocaleString("en-US")} credits.
                </p>
              </>
            )}
          </div>
        </div>
      </section>
      <section className="reading-faq" aria-labelledby="faq-title">
        <h2 id="faq-title" data-enter>
          {faqTitle ?? (
            <>
              A few things
              <br />
              to know.
            </>
          )}
        </h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question} data-enter>
              <summary>
                {question}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
          <Link href={localizedPath(lang, "/privacy")} className="design-text-link">
            {copy?.t.privacy ?? "Image handling & privacy"} <ArrowUpRight size={20} />
          </Link>
        </div>
      </section>
      <nav
        aria-label={copy?.ui.site ?? "Languages"}
        className="flex flex-wrap justify-center gap-x-6 gap-y-3 px-5 py-8 text-sm underline underline-offset-4"
      >
        {languages.map((lang) => (
          <a key={lang} lang={locales[lang].tag} hrefLang={locales[lang].tag} href={localizedPath(lang, "/")}>
            {locales[lang].name}
          </a>
        ))}
      </nav>
    </>
  );
}

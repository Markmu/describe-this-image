import Link from "next/link";
import { labels } from "@/lib/i18n/labels";
import type { Translation } from "@/lib/i18n/routes";
import { PlanOptions } from "@/components/PlanOptions";
import { billingEnabled } from "@/lib/billing/configuration";
import * as plan from "@/lib/plans";
import type { Labels } from "@/lib/i18n/messages";

export function LocalPlans({ lang, ui, starter }: { lang: Translation; ui: Labels; starter: string }) {
  const t = labels(lang);
  const offers = [
    ["free", t.free, "$0", plan.GUEST_FREE_CREDITS, t.free],
    ["starter", starter, plan.STARTER_PRICE, plan.STARTER_CREDITS, t.once],
    ["pro-month", "Pro", plan.PRO_MONTH_PRICE, plan.PRO_MONTH_CREDITS, t.month],
    ["pro-year", "Pro", plan.PRO_YEAR_PRICE, plan.PRO_YEAR_MONTHLY_CREDITS, t.year],
  ] as const;
  return (
    <section className="pricing-plans">
      <PlanOptions
        lang={lang}
        canPurchase={billingEnabled()}
        plans={offers.map(([id, name, price, credits, period]) => {
          const allowancePeriod = id.startsWith("pro") ? t.perMonth : "";
          return {
            id,
            name,
            price,
            period: "USD · " + period,
            allowance: credits / plan.CREDITS_PER_IMAGE + " " + t.images,
            allowancePeriod,
            credits: [credits, ui.credits, allowancePeriod].join(" "),
            label: id === "free" ? ui.generate : t.choose,
            features: [
              [ui.cost, plan.CREDITS_PER_IMAGE + " " + ui.credits].join(" · "),
              [ui.detailed, ui.short, ui.alt, ui.social].join(" · "),
              t.batch + " · CSV",
              ...(id === "free" ? [ui.offer] : []),
            ],
          };
        })}
      />
      <p className="pricing-terms">
        <Link className="underline" href={`/${lang}/terms`}>
          {t.terms}
        </Link>{" "}
        ·{" "}
        <Link className="underline" href={`/${lang}/refund-policy`}>
          {t.refund}
        </Link>
      </p>
    </section>
  );
}

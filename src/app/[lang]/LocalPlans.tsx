import Link from "next/link";
import { labels } from "@/lib/i18n/labels";
import type { Translation } from "@/lib/i18n/routes";
import { PricingCheckoutButton } from "@/components/PricingCheckoutButton";
import { billingEnabled } from "@/lib/billing/configuration";
import * as plan from "@/lib/plans";
import type { Labels } from "@/lib/i18n/messages";

export function LocalPlans({ lang, ui }: { lang: Translation; ui: Labels }) {
  const t = labels(lang);
  const offers = [
    ["free", t.free, "$0", plan.GUEST_FREE_CREDITS, t.free],
    [
      "starter",
      "Starter Pack",
      plan.STARTER_PRICE,
      plan.STARTER_CREDITS,
      t.once,
    ],
    ["pro-month", "Pro", plan.PRO_MONTH_PRICE, plan.PRO_MONTH_CREDITS, t.month],
    [
      "pro-year",
      "Pro",
      plan.PRO_YEAR_PRICE,
      plan.PRO_YEAR_MONTHLY_CREDITS,
      t.year,
    ],
  ] as const;
  return (
    <section className="pricing-plans">
      <div className="plan-options">
        {offers.map(([id, name, price, credits, period]) => {
          const pro = id.startsWith("pro");
          return (
            <article
              className="plan-option"
              key={id}
              data-featured={id === "pro-year"}
            >
              <h2>{name}</h2>
              <div className="plan-payment">
                <p className="plan-card-price">{price}</p>
                <p className="plan-period">USD · {period}</p>
              </div>
              <div className="plan-allowance">
                <p>
                  <strong>
                    {credits / plan.CREDITS_PER_IMAGE} {t.images}
                  </strong>
                  {pro && <span>{t.perMonth}</span>}
                </p>
                <p className="plan-credits">
                  {credits} {ui.credits} {pro && t.perMonth}
                </p>
              </div>
              <div className="plan-card-action">
                {id === "free" ? (
                  <Link className="quiet-button" href={`/${lang}#describer`}>
                    {ui.generate}
                  </Link>
                ) : (
                  billingEnabled() && (
                    <PricingCheckoutButton
                      offerId={id}
                      returnTo={`/${lang}/pricing`}
                      label={t.choose}
                      featured={id === "pro-year"}
                    />
                  )
                )}
              </div>
              <ul className="plan-features">
                <li>
                  {ui.cost} · {plan.CREDITS_PER_IMAGE} {ui.credits}
                </li>
                <li>
                  {ui.detailed} · {ui.short} · {ui.alt} · {ui.social}
                </li>
                {/* Batches and CSV export come with every account; Pro differs by its monthly credits. */}
                <li>{t.batch} · CSV</li>
                {id === "free" && <li>{ui.offer}</li>}
              </ul>
            </article>
          );
        })}
      </div>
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

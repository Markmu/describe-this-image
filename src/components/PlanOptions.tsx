import Link from "next/link";
import { PricingCheckoutButton } from "./PricingCheckoutButton";
import type { ActiveOfferId } from "@/lib/billing/types";
import { localizedPath, type Locale } from "@/lib/i18n/routes";

type Plan = {
  id: "free" | ActiveOfferId;
  name: string;
  description?: string;
  price: string;
  period: string;
  allowance: string;
  allowancePeriod: string;
  credits: string;
  label: string;
  features: readonly string[];
};

export function PlanOptions({
  plans,
  canPurchase,
  lang = "en",
}: {
  plans: readonly Plan[];
  canPurchase: boolean;
  lang?: Locale;
}) {
  return (
    <div className="plan-options">
      {plans.map((plan) => (
        <article
          className="plan-option"
          data-featured={plan.id === "pro-year"}
          key={plan.id}
          aria-labelledby={"plan-" + plan.id}
        >
          <h2 id={"plan-" + plan.id}>{plan.name}</h2>
          {plan.description && <p className="plan-description">{plan.description}</p>}
          <div className="plan-payment">
            <p className="plan-card-price">{plan.price}</p>
            <p className="plan-period">{plan.period}</p>
          </div>
          <div className="plan-allowance">
            <p>
              <strong>{plan.allowance}</strong>
              <span>{plan.allowancePeriod}</span>
            </p>
            <p className="plan-credits">{plan.credits}</p>
          </div>
          {(plan.id === "free" || canPurchase) && (
            <div className="plan-card-action">
              {plan.id === "free" ? (
                <Link className="quiet-button" href={localizedPath(lang, "/") + "#describer"}>
                  {plan.label}
                </Link>
              ) : (
                <PricingCheckoutButton
                  offerId={plan.id}
                  returnTo={lang === "en" ? undefined : localizedPath(lang, "/pricing")}
                  label={plan.label}
                  featured={plan.id === "pro-year"}
                />
              )}
            </div>
          )}
          <ul className="plan-features">
            {plan.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

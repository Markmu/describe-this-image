import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowUpRight } from "lucide-react";
import { requireAccountPage } from "@/lib/account/session";
import { getBillingSummary, getCreditActivity, getCreditSummary } from "@/lib/account/queries";

import { CREDITS_PER_IMAGE, STARTER_CREDITS, STARTER_IMAGES, STARTER_PRICE } from "@/lib/plans";
import {
  AccountDataError,
  AccountHeader,
  AccountLoading,
  AccessDetails,
} from "@/components/account/AccountShell";
import { RefreshAccount } from "@/components/account/AccountActions";
import { AccountHistory } from "@/components/account/AccountHistory";
import { PricingCheckoutButton } from "@/components/PricingCheckoutButton";
import { billingEnabled } from "@/lib/billing/configuration";

import { accountText, english, type AccountCopy } from "@/lib/account/text";

async function PlansContent({ copy }: { copy: AccountCopy }) {
  const { t, href, accountDate, accountNumber } = accountText(copy);
  await connection();
  const userId = await requireAccountPage(href("/account/plans"));
  const canPurchase = billingEnabled();
  const [credits, billing, activity] = await Promise.allSettled([
    getCreditSummary(userId),
    getBillingSummary(userId),
    getCreditActivity(userId),
  ]);
  const summary = credits.status === "fulfilled" ? credits.value : null;
  const history = activity.status === "fulfilled" ? activity.value : null;
  return (
    <div className="account-content">
      <div className="account-overview">
        <section className="account-panel account-balance" aria-labelledby="balance-title">
          <div className="account-section-top">
            <h2 id="balance-title">{t("Available credits")}</h2>
            <RefreshAccount />
          </div>
          {summary ? (
            <>
              <p className="account-balance-value">
                {accountNumber(summary.remaining)}
                <span> {t("credits")}</span>
              </p>
              <p className="account-balance-caption">
                {t("Image descriptions available")} · {accountNumber(summary.descriptions)}
              </p>
              <p className="account-help">
                {CREDITS_PER_IMAGE}{" "}
                {t(
                  "credits per image, with daily credits used first. One free image resets at 00:00 UTC, subject to daily capacity.",
                )}
              </p>
              <Link className="account-text-link" href="#credit-breakdown">
                {t("View credit breakdown")}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              {canPurchase && summary.remaining < CREDITS_PER_IMAGE && (
                <Link className="account-text-link" href="#more-credits">
                  {t("Add credits")}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              )}
            </>
          ) : (
            <AccountDataError title={t("Credit balance")} />
          )}
        </section>
        <section className="account-panel" aria-label={t("Current access")}>
          {billing.status === "fulfilled" ? (
            <AccessDetails billing={billing.value} compact />
          ) : (
            <>
              <h2>{t("Current access")}</h2>
              <AccountDataError title={t("Subscription details")} />
            </>
          )}
        </section>
      </div>
      <div className="account-ledger-columns">
        <section id="credit-breakdown" className="account-panel" aria-labelledby="breakdown-title">
          <div className="account-section-top">
            <h2 id="breakdown-title">{t("Credit breakdown")}</h2>
            <span className="account-help">{t("Available sources")}</span>
          </div>
          {summary ? (
            <>
              <table className="account-table account-credit-table">
                <caption className="sr-only">{t("Available credits by source")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t("Source")}</th>
                    <th scope="col">{t("Available")}</th>
                    <th scope="col">{t("Expiry")}</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.sources.map((source) => (
                    <tr key={source.id}>
                      <td>
                        <span>{t(source.label)}</span>
                        {source.kind === "subscription" && (
                          <div className="account-credit-progress">
                            <progress
                              aria-label={t("Monthly credits remaining")}
                              value={source.remaining}
                              max={source.amount}
                            />
                            <small>
                              {t("Credits remaining")} · {accountNumber(source.remaining)} /{" "}
                              {accountNumber(source.amount)}
                            </small>
                          </div>
                        )}
                      </td>
                      <td className="account-numeric" data-unit={t("credits")}>
                        {accountNumber(source.remaining)}
                      </td>
                      <td className="account-expiry">
                        {source.expiresAt ? (
                          <time dateTime={source.expiresAt}>{accountDate(source.expiresAt)}</time>
                        ) : (
                          t("No expiry")
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {summary.sources.length === 0 && (
                <p className="account-empty">{t("No credit sources available.")}</p>
              )}
              {summary.nextWindow && (
                <p className="account-window-note">
                  {t("Next monthly allowance")} · {accountNumber(summary.nextWindow.amount)} {t("credits")} ·{" "}
                  <time dateTime={summary.nextWindow.startsAt}>
                    {accountDate(summary.nextWindow.startsAt)}
                  </time>
                </p>
              )}
              <p className="account-help">
                {t(
                  "Subscription credits expire at the end of each monthly window. Future windows are excluded from your available balance. Dates in UTC.",
                )}
              </p>
            </>
          ) : (
            <AccountDataError title={t("Credit sources")} />
          )}
        </section>
        <AccountHistory key={JSON.stringify(history)} kind="credits" initial={history} />
      </div>
      {canPurchase && (
        <section id="more-credits" className="account-purchase" aria-labelledby="more-title">
          <div>
            <h2 id="more-title">{t("Need more credits?")}</h2>
            <p>
              {t("Starter Pack")} · {STARTER_PRICE} · {t("One-time payment")}
              <br />
              {accountNumber(STARTER_CREDITS)} {t("credits")} · {t("Image descriptions")} · {STARTER_IMAGES} ·{" "}
              {t("No expiry")}
            </p>
            <p className="account-help">
              {t("Batch processing and CSV export work with any credits, including this pack.")}
            </p>
          </div>
          <div className="account-purchase-actions">
            <PricingCheckoutButton
              offerId="starter"
              label={t("Buy Starter Pack")}
              returnTo={href("/account/plans")}
              className="account-button account-button-primary"
            />
            <Link className="account-text-link" href={href("/pricing")}>
              {t("Explore Pro plans")}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

export function PlansPage({ copy = english }: { copy?: AccountCopy }) {
  const { t, href } = accountText(copy);
  return (
    <>
      <AccountHeader
        title={t("Plans and credits")}
        page="plans"
        action={
          <Link href={href("/pricing")} className="account-button account-button-secondary">
            {t("Explore plans")}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        }
      />
      <Suspense fallback={<AccountLoading label={t("Loading your credits…")} />}>
        <PlansContent copy={copy} />
      </Suspense>
    </>
  );
}

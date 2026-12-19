import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowUpRight } from "lucide-react";
import { requireAccountPage } from "@/lib/account/session";
import { getAccountPayments, getBillingSummary } from "@/lib/account/queries";
import { listExtensionGrants } from "@/lib/extension/grants";
import { ExtensionSignIns } from "@/components/extension/ExtensionSignIns";

import {
  AccountDataError,
  AccountHeader,
  AccountLoading,
  AccessDetails,
} from "@/components/account/AccountShell";
import { BillingPortalButton, RefreshAccount } from "@/components/account/AccountActions";
import { AccountHistory } from "@/components/account/AccountHistory";
import { billingEnabled } from "@/lib/billing/configuration";

import { accountText, english, type AccountCopy } from "@/lib/account/text";

async function BillingContent({ copy }: { copy: AccountCopy }) {
  const { t, href, lang, accountDate, accountMoney } = accountText(copy);
  await connection();
  const userId = await requireAccountPage(href("/account/billing"));
  const canManagePayments = billingEnabled();
  const [billing, payments, signIns] = await Promise.allSettled([
    getBillingSummary(userId),
    getAccountPayments(userId),
    listExtensionGrants(userId),
  ]);
  const summary = billing.status === "fulfilled" ? billing.value : null;
  const history = payments.status === "fulfilled" ? payments.value : null;
  const grants = signIns.status === "fulfilled" ? signIns.value : null;
  return (
    <div className="account-content">
      <div className="account-overview account-billing-overview">
        <section className="account-panel" aria-label={t("Subscription")}>
          {summary ? (
            <AccessDetails billing={summary} />
          ) : (
            <>
              <h2>{t("Subscription")}</h2>
              <AccountDataError title={t("Subscription details")} />
            </>
          )}
        </section>
        <section className="account-panel account-payment-details" aria-labelledby="payment-details-title">
          <h2 id="payment-details-title">{t("Payment details")}</h2>
          {!canManagePayments ? (
            <p>{t("Payments are currently unavailable.")}</p>
          ) : summary && !summary.canOpenPortal ? (
            <>
              <p className="account-plan-name">{t("No billing account yet")}</p>
              <p className="account-help">
                {t("A billing account is linked after checkout. Explore plans to make your first purchase.")}
              </p>
              <Link className="account-button account-button-primary" href={href("/pricing")}>
                {t("View plans")}
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <p>
                {t("Manage payment methods, billing address, receipts, and subscription changes in Creem.")}
              </p>
              <BillingPortalButton />
              <p className="account-help">{t("You can also use the portal link in your Creem receipt.")}</p>
            </>
          )}
        </section>
      </div>
      {summary && summary.pendingOrders.length > 0 && (
        <section className="account-panel" aria-labelledby="pending-title">
          <div className="account-section-top">
            <h2 id="pending-title">{t("Awaiting payment confirmation")}</h2>
            <span className="account-status">{t("Pending")}</span>
          </div>
          <p className="account-help">
            {t("A checkout is awaiting confirmation. Check its status before starting another payment.")}
          </p>
          <ul className="account-pending-orders">
            {summary.pendingOrders.map((order) => (
              <li key={order.id}>
                <div>
                  <span>
                    {t(order.name)} · {accountMoney(order.amountCents, order.currency)}
                  </span>
                  <small>
                    {t("Started")} {accountDate(order.createdAt)}
                  </small>
                </div>
                <Link
                  href={`${lang === "en" ? "/billing/success" : href("/account/order")}?local_order_id=${encodeURIComponent(order.id)}`}
                  className="account-text-link"
                >
                  {t("Check status")}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <AccountHistory key={JSON.stringify(history)} kind="payments" initial={history} />
      <ExtensionSignIns key={JSON.stringify(grants)} grants={grants} />
      <section className="account-billing-footnote" aria-label={t("Credits help")}>
        <p>{t("Looking for your balance and monthly credit windows?")}</p>
        <Link href={href("/account/plans")} className="account-text-link">
          {t("Plans and credits")}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}

export function BillingPage({ copy = english }: { copy?: AccountCopy }) {
  const { t } = accountText(copy);
  return (
    <>
      <AccountHeader title={t("Manage billing")} page="billing" action={<RefreshAccount />} />
      <Suspense fallback={<AccountLoading label={t("Loading your billing details…")} />}>
        <BillingContent copy={copy} />
      </Suspense>
    </>
  );
}

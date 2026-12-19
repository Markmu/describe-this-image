"use client";
import { useAccountText } from "@/components/account/AccountLocale";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { RefreshAccount } from "./AccountActions";

import type { BillingSummary } from "@/lib/account/types";

export function AccountHeader({
  title,
  page,
  action,
}: {
  title: string;
  page: "plans" | "billing" | "history";
  action?: React.ReactNode;
}) {
  const { t, href } = useAccountText();
  return (
    <>
      <div className="account-page-heading">
        <div>
          <h1>{title}</h1>
          <p>
            {page === "history"
              ? t("Find your past descriptions and copy the words you need.")
              : page === "plans"
                ? t("Your credits, their windows, and room for more images.")
                : t("Your subscription, payments, and billing controls.")}
          </p>
        </div>
        {action}
      </div>
      <nav className="account-page-tabs" aria-label={t("Account navigation")}>
        <Link
          href={href("/account/history")}
          prefetch={false}
          aria-current={page === "history" ? "page" : undefined}
        >
          {t("Description history")}
        </Link>
        <Link
          href={href("/account/plans")}
          prefetch={false}
          aria-current={page === "plans" ? "page" : undefined}
        >
          {t("Plans and credits")}
        </Link>
        <Link
          href={href("/account/billing")}
          prefetch={false}
          aria-current={page === "billing" ? "page" : undefined}
        >
          {t("Manage billing")}
        </Link>
      </nav>
    </>
  );
}

export function AccountDataError({ title }: { title: string }) {
  const { t } = useAccountText();
  return (
    <div className="account-data-error" role="alert">
      <p>
        {title} {t("could not be loaded. Your account data has not been changed.")}
      </p>
      <RefreshAccount />
    </div>
  );
}

export function AccountLoading({ label }: { label?: string }) {
  const { t } = useAccountText();
  return (
    <div className="account-loading" role="status">
      <p>{label ?? t("Loading your account…")}</p>
      <div className="account-loading-line" />
      <div className="account-loading-line" />
    </div>
  );
}

export function AccessDetails({ billing, compact = false }: { billing: BillingSummary; compact?: boolean }) {
  const { t, href, accountDate } = useAccountText();
  const subscription = billing.subscription;
  return (
    <>
      <div className="account-section-top">
        <h2>{compact ? t("Current access") : t("Subscription")}</h2>
        {subscription && <span className="account-status">{t(subscription.statusLabel)}</span>}
      </div>
      <p className="account-plan-name">
        {subscription?.hasAccess
          ? t(subscription.name)
          : compact
            ? t("Free access")
            : subscription
              ? t(subscription.name)
              : t("No active subscription")}
      </p>
      {subscription ? (
        <>
          <dl className="account-facts">
            <div>
              <dt>{t("Billing interval")}</dt>
              <dd>{subscription.interval === "yearly" ? t("Yearly") : t("Monthly")}</dd>
            </div>
            <div>
              <dt>
                {subscription.hasAccess
                  ? t("Paid access until")
                  : subscription.statusLabel === "Expired"
                    ? t("Paid period ended")
                    : t("Recorded paid-through date")}
              </dt>
              <dd>
                <time dateTime={subscription.paidThrough}>{accountDate(subscription.paidThrough)}</time>
              </dd>
            </div>
          </dl>
          <p className="account-help">
            {subscription.hasAccess
              ? subscription.status === "active"
                ? t("Your monthly Pro credits are included during your paid period.")
                : t("Renewal is canceled. Your Pro credits remain available until your paid period ends.")
              : subscription.statusLabel === "Expired"
                ? t("Your paid period has ended. Purchased credits keep their own expiry terms.")
                : t(
                    "Payment status needs confirmation. Open the billing portal to review your subscription.",
                  )}
          </p>
        </>
      ) : (
        <p className="account-help">
          {compact
            ? t(
                "Batch descriptions and CSV export come with every signed-in account. A Starter Pack adds credits; Pro adds monthly credits.",
              )
            : t("Starter Pack purchases are credit packs, with no recurring subscription.")}
        </p>
      )}
      {compact && (
        <Link href={href("/account/billing")} className="account-text-link">
          {t("Manage billing")}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      )}
    </>
  );
}

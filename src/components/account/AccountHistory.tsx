"use client";

import { useAccountText } from "@/components/account/AccountLocale";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { accountLoginUrl } from "@/lib/account/navigation";
import type { AccountPage, AccountPayment, CreditActivity } from "@/lib/account/types";

type HistoryProps =
  | { kind: "credits"; initial: AccountPage<CreditActivity> | null }
  | { kind: "payments"; initial: AccountPage<AccountPayment> | null };

export function AccountHistory({ kind, initial }: HistoryProps) {
  const { t, href, accountDate, accountMoney, accountNumber, detail, lang } = useAccountText();
  const [items, setItems] = useState<(CreditActivity | AccountPayment)[]>(initial?.items ?? []);
  const [cursor, setCursor] = useState(initial?.nextCursor ?? null);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [unavailable, setUnavailable] = useState(!initial);
  const [error, setError] = useState(initial ? "" : t("History could not be loaded. Please try again."));
  const lock = useRef(false);
  const router = useRouter();
  async function load() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(
        `/api/account/${kind}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
        { cache: "no-store", signal: AbortSignal.timeout(15000) },
      );
      const data = await response.json();
      if (response.status === 401) {
        router.push(accountLoginUrl(href(kind === "credits" ? "/account/plans" : "/account/billing")));
        return;
      }
      if (!response.ok) throw new Error(data.error || "History could not be loaded. Please try again.");
      setItems((previous) => {
        const seen = new Set(previous.map((item) => item.id));
        return [
          ...previous,
          ...data.items.filter((item: CreditActivity | AccountPayment) => !seen.has(item.id)),
        ];
      });
      setCursor(data.nextCursor);
      setUnavailable(false);
      setExpanded(true);
    } catch (error) {
      setError(
        lang === "en" && error instanceof Error
          ? error.message
          : t("History could not be loaded. Please try again."),
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const title = kind === "credits" ? t("Recent credit activity") : t("Payment history");
  const visible = expanded ? items : items.slice(0, 4);
  return (
    <section className="account-panel account-history" aria-labelledby={`${kind}-history-title`}>
      <div className="account-section-top">
        <h2 id={`${kind}-history-title`}>{title}</h2>
        {!expanded && items.length > 4 && (
          <button className="account-text-link" onClick={() => setExpanded(true)}>
            {kind === "credits" ? t("View all activity") : t("View all payments")}
          </button>
        )}
      </div>
      <p className="account-help">
        {kind === "credits"
          ? t("Credits added, reserved, returned, and monthly windows. Dates in UTC.")
          : t(
              "Verified transactions, including renewals. Dates in UTC. Receipts and transaction amounts are available in Creem.",
            )}
      </p>
      {visible.length > 0 && (
        <table className={`account-table${kind === "payments" ? " account-payment-table" : ""}`}>
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">{kind === "credits" ? t("Activity") : t("Payment")}</th>
              <th scope="col">{t("Date")}</th>
              <th scope="col">{kind === "credits" ? t("Credit change") : t("Status")}</th>
              {kind === "payments" && <th scope="col">{t("Amount")}</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id}>
                <td>
                  {"label" in item ? (
                    <>
                      <span>{t(item.label)}</span>
                      {item.detail && <small>{detail(item.detail)}</small>}
                    </>
                  ) : (
                    <>
                      <span>{t(item.name)}</span>
                      <small>
                        {item.periodStart && item.periodEnd
                          ? `${accountDate(item.periodStart)} – ${accountDate(item.periodEnd)}`
                          : t("One-time purchase")}
                      </small>
                    </>
                  )}
                </td>
                <td className="account-date">
                  <time dateTime={item.createdAt}>{accountDate(item.createdAt)}</time>
                </td>
                <td className={kind === "credits" ? "account-numeric" : "account-payment-status"}>
                  {"delta" in item ? (
                    <span>
                      {item.delta === null ? "—" : `${item.delta > 0 ? "+" : ""}${accountNumber(item.delta)}`}
                    </span>
                  ) : (
                    <span className="account-status">
                      {item.status === "reversed" ? t("Reversed") : t("Confirmed")}
                    </span>
                  )}
                </td>
                {kind === "payments" && (
                  <td
                    className="account-numeric"
                    title={
                      "amountCents" in item && item.amountCents !== null
                        ? t("Verified transaction amount")
                        : t("View transaction amounts in Creem")
                    }
                  >
                    {"amountCents" in item && item.amountCents !== null
                      ? accountMoney(item.amountCents)
                      : "—"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!unavailable && items.length === 0 && (
        <p className="account-empty">
          {kind === "credits"
            ? t("No credit activity to show.")
            : t("No payments yet. Purchases will appear here after confirmation.")}
        </p>
      )}
      {error && (
        <p role="alert" className="account-inline-error">
          {error}
        </p>
      )}
      {(unavailable || (expanded && cursor)) && (
        <button
          className="account-button account-button-secondary account-history-more"
          disabled={pending}
          onClick={load}
          aria-busy={pending}
        >
          {pending ? t("Loading…") : error ? t("Retry") : t("Load more")}
        </button>
      )}
      {expanded && items.length > 0 && (
        <p className="account-help account-history-count" role="status">
          {accountNumber(items.length)} {t("entries shown")}
          {cursor ? " · " + t("More available") : ""}
        </p>
      )}
    </section>
  );
}

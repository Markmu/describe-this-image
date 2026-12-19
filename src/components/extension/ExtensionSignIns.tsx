"use client";

import { useAccountText } from "@/components/account/AccountLocale";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ExtensionGrant } from "@/lib/extension/grants";

// Lists the user's extension sign-ins on the account page; each can be revoked here,
// which is the website-side equivalent of the extension's own Sign out.
export function ExtensionSignIns({ grants: initial }: { grants: ExtensionGrant[] | null }) {
  const { t, lang } = useAccountText();
  const router = useRouter();
  const [grants, setGrants] = useState(initial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const lock = useRef(false);

  async function revoke(id: string) {
    if (lock.current) return;
    lock.current = true;
    setPending(id);
    setError("");
    try {
      const response = await fetch("/api/extension/grants/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Revoking the sign-in failed. Please try again.");
      setGrants(
        (current) =>
          current?.map((grant) =>
            grant.id === id ? { ...grant, revokedAt: new Date().toISOString() } : grant,
          ) ?? current,
      );
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error && error.name === "TimeoutError"
          ? t("The request timed out. Please try again.")
          : lang === "en" && error instanceof Error
            ? error.message
            : t("Revoking the sign-in failed. Please try again."),
      );
    } finally {
      lock.current = false;
      setPending(null);
    }
  }

  return (
    <section className="account-panel" aria-labelledby="extension-signins-title">
      <div className="account-section-top">
        <h2 id="extension-signins-title">{t("Extension sign-ins")}</h2>
      </div>
      {!grants ? (
        <AccountDataErrorFallback />
      ) : grants.length === 0 ? (
        <p className="account-help">
          {t("No browser extension is signed in. Open the authorization page from your extension.")}{" "}
          <Link href="/extension/authorize" className="account-text-link">
            {t("Authorization page")}
          </Link>
        </p>
      ) : (
        <ul className="account-pending-orders">
          {grants.map((grant) => (
            <li key={grant.id}>
              <div>
                <span>
                  {grant.revokedAt ? t("Revoked") : t("Active")} {t("· Chrome extension")}
                  {grant.clientId ? ` ${grant.clientId.slice(0, 8)}…` : ""}
                </span>
                <small>
                  {t("Authorized")} {new Date(grant.createdAt).toISOString().slice(0, 10)}
                  {grant.lastUsedAt
                    ? ` · ${t("Last used")} ${new Date(grant.lastUsedAt).toISOString().slice(0, 10)}`
                    : ""}{" "}
                  ·{" "}
                  {grant.revokedAt
                    ? t("disconnected")
                    : `${t("Expires")} ${new Date(grant.expiresAt).toISOString().slice(0, 10)}`}
                </small>
              </div>
              {!grant.revokedAt && (
                <button
                  type="button"
                  className="account-text-link"
                  onClick={() => revoke(grant.id)}
                  disabled={pending === grant.id}
                  aria-busy={pending === grant.id}
                >
                  {pending === grant.id ? t("Revoking…") : t("Revoke")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="account-inline-error">
          {error}
        </p>
      )}
    </section>
  );
}

function AccountDataErrorFallback() {
  const { t } = useAccountText();
  return (
    <>
      <h2>{t("Extension sign-ins")}</h2>
      <p className="account-help">
        {t("Extension sign-ins could not be loaded. Refresh the page to try again.")}
      </p>
    </>
  );
}

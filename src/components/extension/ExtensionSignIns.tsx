'use client';

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ExtensionGrant } from "@/lib/extension/grants";

// Lists the user's extension sign-ins on the account page; each can be revoked here,
// which is the website-side equivalent of the extension's own Sign out.
export function ExtensionSignIns({ grants: initial }: { grants: ExtensionGrant[] | null }) {
  const router = useRouter();
  const [grants, setGrants] = useState(initial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const lock = useRef(false);

  async function revoke(id: string) {
    if (lock.current) return;
    lock.current = true; setPending(id); setError("");
    try {
      const response = await fetch("/api/extension/grants/revoke", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), signal: AbortSignal.timeout(15000) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Revoking the sign-in failed. Please try again.");
      setGrants(current => current?.map(grant => grant.id === id ? { ...grant, revokedAt: new Date().toISOString() } : grant) ?? current);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error && error.name !== "TimeoutError" ? error.message : "The request timed out. Please try again.");
    } finally { lock.current = false; setPending(null); }
  }

  return <section className="account-panel" aria-labelledby="extension-signins-title">
    <div className="account-section-top"><h2 id="extension-signins-title">Extension sign-ins</h2></div>
    {!grants ? <AccountDataErrorFallback /> : grants.length === 0 ? <p className="account-help">No browser extension is signed in. Extensions connect from <Link href="/extension/authorize" className="account-text-link">the authorization page</Link>, opened from the extension itself.</p>
      : <ul className="account-pending-orders">{grants.map(grant => <li key={grant.id}>
        <div><span>{grant.revokedAt ? "Revoked" : "Active"} · Chrome extension{grant.clientId ? ` ${grant.clientId.slice(0, 8)}…` : ""}</span>
          <small>Authorized {new Date(grant.createdAt).toISOString().slice(0, 10)}{grant.lastUsedAt ? ` · last used ${new Date(grant.lastUsedAt).toISOString().slice(0, 10)}` : ""} · {grant.revokedAt ? "disconnected" : `expires ${new Date(grant.expiresAt).toISOString().slice(0, 10)}`}</small></div>
        {!grant.revokedAt && <button type="button" className="account-text-link" onClick={() => revoke(grant.id)} disabled={pending === grant.id} aria-busy={pending === grant.id}>{pending === grant.id ? "Revoking…" : "Revoke"}</button>}
      </li>)}</ul>}
    {error && <p role="alert" className="account-inline-error">{error}</p>}
  </section>;
}

function AccountDataErrorFallback() {
  return <><h2>Extension sign-ins</h2><p className="account-help">Extension sign-ins could not be loaded. Refresh the page to try again.</p></>;
}

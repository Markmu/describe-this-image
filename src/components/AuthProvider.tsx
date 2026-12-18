'use client';

import { SessionProvider, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

type Usage = { remaining?: number; canBatch?: boolean; generationAvailable: boolean; error?: string };
const UsageContext = createContext<{ usage: Usage | null; updateBalance: (remaining?: number) => void } | null>(null);

export function useUsage() {
  const value = useContext(UsageContext);
  if (!value) throw new Error("Missing usage provider");
  return value;
}

function UsageProvider({ children }: { children: React.ReactNode }) {
  const { data, status } = useSession();
  const path = usePathname();
  const owner = status === "loading" || path.startsWith("/admin") ? null : data?.user?.id ?? status;
  const [snapshot, setSnapshot] = useState<{ owner: string; usage: Usage } | null>(null);
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/usage", { cache: "no-store", signal })
      .then(response => response.json())
      .then(usage => { if (!signal.aborted) setSnapshot({ owner, usage }); })
      .catch(() => { if (!signal.aborted) setSnapshot({ owner, usage: { generationAvailable: false } }); });
    return () => controller.abort();
  }, [owner, path]);

  function updateBalance(remaining?: number) {
    if (typeof remaining !== "number") return;
    setSnapshot(current => current && current.owner === owner
      ? { owner, usage: { ...current.usage, remaining } } : current);
  }
  const usage = snapshot?.owner === owner ? snapshot.usage : null;
  return <UsageContext.Provider value={{ usage, updateBalance }}>{children}</UsageContext.Provider>;
}

export function CreditBalance({ label = "credits" }: { label?: string }) {
  const { usage } = useUsage();
  const amount = usage?.remaining;
  return <span className="header-balance" role="status" aria-atomic="true" title={usage?.error}>
    <strong>{typeof amount === "number" ? amount.toLocaleString("en-US") : usage ? "—" : "…"}</strong>{" "}
    {amount === 1 && label === "credits" ? "credit" : label}
  </span>;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider><UsageProvider>{children}</UsageProvider></SessionProvider>;
}

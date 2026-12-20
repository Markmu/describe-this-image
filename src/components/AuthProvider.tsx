"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";

import { readUsage, canGenerate, type Usage } from "@/lib/usage-client";
import { useAccountText } from "./account/AccountLocale";

type UsageState = {
  usage: Usage | null;
  failed: boolean;
  retry: () => Promise<Usage | null>;
  updateBalance: (remaining?: number) => void;
};
const UsageContext = createContext<UsageState | null>(null);

export function useUsage() {
  const value = useContext(UsageContext);
  if (!value) throw new Error("Missing usage provider");
  return value;
}

function UsageProvider({ children }: { children: React.ReactNode }) {
  const { data, status } = useSession();
  const path = usePathname();
  const owner = status === "loading" || path.startsWith("/admin") ? null : (data?.user?.id ?? status);
  const [snapshot, setSnapshot] = useState<{ owner: string; path: string; usage: Usage | null } | null>(null);
  const pending = useRef<AbortController | null>(null);
  const retry = useCallback(async () => {
    if (!owner || pending.current) return null;
    const request = new AbortController();
    pending.current = request;
    return readUsage(request.signal).then((usage) => {
      if (request.signal.aborted) return null;
      pending.current = null;
      setSnapshot({ owner, path, usage });
      return usage;
    });
  }, [owner, path]);

  useEffect(() => {
    void retry();
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [retry]);

  function updateBalance(remaining?: number) {
    if (typeof remaining !== "number") return;
    setSnapshot((current) =>
      current?.usage && current.owner === owner && current.path === path
        ? { owner, path, usage: { ...current.usage, remaining } }
        : current,
    );
  }
  const current = snapshot?.owner === owner && snapshot.path === path ? snapshot : null;
  return (
    <UsageContext.Provider
      value={{ usage: current?.usage ?? null, failed: current?.usage === null, retry, updateBalance }}
    >
      {children}
    </UsageContext.Provider>
  );
}

export function useGenerationAccess(batch = false) {
  const state = useUsage();
  const { usage, failed, retry } = state;
  return {
    ...state,
    enabled: failed || canGenerate(usage, batch),
    confirm: async () => canGenerate(failed ? await retry() : usage, batch),
  };
}

export function UsageNotice() {
  const { usage, failed, retry } = useUsage();
  const { t } = useAccountText();
  const [checking, setChecking] = useState(false);
  if (!failed && usage?.generationAvailable !== false) return null;
  return (
    <div className="desk-note" role="status">
      {failed
        ? t("Couldn’t check your credits. We’ll check again before uploading.")
        : t("Image generation is temporarily unavailable. Please try again later.")}{" "}
      <button
        type="button"
        className="underline underline-offset-4"
        disabled={checking}
        onClick={async () => {
          setChecking(true);
          await retry();
          setChecking(false);
        }}
      >
        {checking ? t("Checking…") : t("Retry")}
      </button>
    </div>
  );
}

export function CreditBalance({ label = "credits", membersOnly = false }: { label?: string; membersOnly?: boolean }) {
  const { usage, failed, retry } = useUsage();
  const { t } = useAccountText();
  const { status } = useSession();
  if (membersOnly && status !== "authenticated") return null;
  if (failed)
    return (
      <button type="button" className="header-balance" onClick={() => void retry()} title={t("Retry")}>
        <strong>↻</strong> {label}
      </button>
    );
  const amount = usage?.remaining;
  return (
    <span className="header-balance" role="status" aria-atomic="true">
      <strong>{typeof amount === "number" ? amount.toLocaleString("en-US") : usage ? "—" : "…"}</strong>{" "}
      {amount === 1 && label === "credits" ? "credit" : label}
    </span>
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <UsageProvider>{children}</UsageProvider>
    </SessionProvider>
  );
}

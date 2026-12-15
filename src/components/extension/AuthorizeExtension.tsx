'use client';

import { useRef, useState } from "react";
import Link from "next/link";

// Minimal shape of the chrome.runtime API Chrome exposes on pages listed in an
// extension's externally_connectable manifest key.
type PageRuntime = { sendMessage(id: string, message: unknown): Promise<unknown> };
type ChromeWithRuntime = { chrome?: { runtime?: PageRuntime } };

type Status = "idle" | "working" | "delivered" | "manual" | "error";

const MESSAGE_TYPE = "dti:authorize";

export function AuthorizeInvalid() {
  return <>
    <h1 className="text-3xl font-semibold">Invalid authorization request</h1>
    <p className="text-zinc-600">Open this page from the Describe This Image extension by choosing “Connect account” in its side panel.</p>
    <Link href="/" className="underline">Return to the home page</Link>
  </>;
}

export function AuthorizeExtension({ client, state, userName }: { client: string; state: string; userName: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const lock = useRef(false);

  async function deliver(code: string) {
    const runtime = (globalThis as ChromeWithRuntime).chrome?.runtime;
    if (!runtime?.sendMessage) return false;
    try {
      const reply = await runtime.sendMessage(client, { type: MESSAGE_TYPE, state, code }) as { ok?: boolean } | undefined;
      return reply?.ok === true;
    } catch { return false; }
  }

  async function authorize() {
    if (lock.current) return;
    lock.current = true; setStatus("working"); setError("");
    try {
      const response = await fetch("/api/extension/grants", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: client, label: "Chrome extension" }), signal: AbortSignal.timeout(15000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.code !== "string") throw new Error(data.error || "Authorization failed. Please try again.");
      setCode(data.code);
      setStatus(await deliver(data.code) ? "delivered" : "manual");
    } catch (error) {
      setError(error instanceof Error && error.name !== "TimeoutError" ? error.message : "Authorization timed out. Please try again.");
      setStatus("error");
    } finally { lock.current = false; }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setError("Clipboard access failed. Select the code and copy it."); }
  }

  if (status === "delivered") return <>
    <h1 className="text-3xl font-semibold">Extension connected</h1>
    <p className="text-zinc-600">The Describe This Image extension can now use the credits of {userName}. You can close this tab and return to the extension.</p>
    <p className="text-sm text-zinc-500">To disconnect, choose “Sign out” in the extension or revoke the sign-in under <Link href="/account/billing" className="underline">Manage billing</Link>.</p>
  </>;

  return <>
    <h1 className="text-3xl font-semibold">Connect the Chrome extension</h1>
    <p className="text-zinc-600">The Describe This Image extension asks for access to {userName}. With your permission it can:</p>
    <ul className="list-disc space-y-1 pl-6 text-zinc-700">
      <li>Generate image descriptions with your credits (10 credits per image, batch processing with an active Pro plan).</li>
      <li>Read your credit balance and Pro status.</li>
    </ul>
    <p className="text-sm text-zinc-500">It cannot read your browsing history or cookies, change your account or make purchases. When you start generation, the extension uploads your selected images to our private Cloudflare R2 storage for processing. See our <Link href="/privacy" className="underline">privacy policy</Link>.</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={authorize} disabled={status === "working"} className="min-h-11 rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white disabled:opacity-50">
        {status === "working" ? "Authorizing…" : "Authorize extension"}</button>
      <Link href="/account/billing" className="min-h-11 rounded-xl border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-800 inline-flex items-center">Cancel</Link>
    </div>
    {status === "manual" && <section className="space-y-3 rounded-xl border border-zinc-200 p-4" aria-label="Authorization code">
      <p className="font-semibold">The extension could not be reached automatically.</p>
      <p className="text-sm text-zinc-600">Copy this code, open the extension’s side panel and paste it under “Paste authorization code”. The code works once and expires in five minutes.</p>
      <code className="block break-all rounded-lg bg-zinc-100 p-3 font-mono text-sm select-all" data-testid="authorize-code">{code}</code>
      <button type="button" onClick={copy} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-4 text-xs font-semibold text-zinc-800">{copied ? "Copied" : "Copy code"}</button>
    </section>}
    {status === "error" && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </>;
}

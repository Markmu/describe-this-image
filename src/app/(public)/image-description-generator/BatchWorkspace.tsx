"use client";

import { ImageSizeAlert } from "@/components/ImageSizeAlert";
import { useAccountText } from "@/components/account/AccountLocale";
import { generationFailure } from "@/lib/image-client";
import { useGenerationAccess, UsageNotice } from "@/components/AuthProvider";
import { useEffect, useRef, useState } from "react";
import { labels } from "@/lib/i18n/labels";
import { locales, type Translation } from "@/lib/i18n/routes";
import type { Labels } from "@/lib/i18n/messages";
import Link from "next/link";
import { Upload, Download, Trash2, LoaderCircle } from "lucide-react";
import { descriptionCsv, IMAGE_SIZE_ERROR, validateImageFile, type ImageOutputs } from "@/lib/image-input";
import { CREDITS_PER_IMAGE } from "@/lib/plans";
import { useCharacterLimit } from "@/components/CharacterLimit";
import { LanguageSelect } from "@/components/LanguageSelect";
import { UserAuthButton } from "@/components/UserAuthButton";
import { generateDescription, ImageRequestError } from "@/lib/image-client";

type Item = {
  id: string;
  file: File;
  preview: string;
  status: "pending" | "processing" | "completed" | "error" | "blocked";
  error?: string;
  outputs?: ImageOutputs;
  language?: string;
};
export function BatchWorkspace({ lang, ui }: { lang?: Translation; ui?: Labels }) {
  const { t: translate, language: displayLanguage } = useAccountText();
  const t = lang ? labels(lang) : undefined;
  const root = lang ? "/" + lang : "";
  const [items, setItems] = useState<Item[]>([]);
  const [language, setLanguage] = useState<string>(lang ? locales[lang].output : "English");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  // Access comes from /api/usage. Batches need a signed-in account (canBatch) and an available image service;
  //  the plan plays no part. `remaining` is the credit balance, kept current from each generation response.
  const { usage: access, enabled: canGenerate, confirm, updateBalance } = useGenerationAccess(true);
  const chars = useCharacterLimit(lang ?? "en", busy);
  const busyRef = useRef(false);
  const urls = useRef(new Set<string>());
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const ownedUrls = urls.current;
    return () => {
      controller.current?.abort();
      ownedUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  function addFiles(files: FileList | File[]) {
    if (busyRef.current) return;
    setError("");
    const accepted: Item[] = [];
    const errors: string[] = [];
    for (const file of Array.from(files)) {
      if (items.length + accepted.length >= 50) {
        errors.push(t?.limit ?? "A batch can contain up to 50 images.");
        break;
      }
      const problem = validateImageFile(file);
      if (problem) {
        errors.push(file.name + ": " + (ui?.invalid ?? problem));
        continue;
      }
      const preview = URL.createObjectURL(file);
      urls.current.add(preview);
      accepted.push({ id: crypto.randomUUID(), file, preview, status: "pending" });
    }
    setItems((current) => [...current, ...accepted]);
    setError(errors.join(" "));
  }
  function remove(id?: string) {
    if (busyRef.current) return;
    setItems((current) =>
      current.filter((item) => {
        if (id && item.id !== id) return true;
        URL.revokeObjectURL(item.preview);
        urls.current.delete(item.preview);
        return false;
      }),
    );
  }
  async function processQueue() {
    if (busyRef.current || chars.invalid) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const cancel = new AbortController();
    controller.current = cancel;
    try {
      if (!(await confirm()) || cancel.signal.aborted) return;
      for (const item of items.filter((entry) => entry.status === "pending" || entry.status === "error")) {
        if (cancel.signal.aborted) break;
        setItems((current) =>
          current.map((entry) =>
            entry.id === item.id ? { ...entry, status: "processing", error: undefined } : entry,
          ),
        );
        try {
          const result = await generateDescription(item.file, language, true, cancel.signal, chars.limit);
          setItems((current) =>
            current.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: "completed", outputs: result.outputs, language: result.language }
                : entry,
            ),
          );
          updateBalance(result.remaining);
        } catch (err) {
          const message =
            generationFailure(err, translate) ??
            ui?.error ??
            (err instanceof Error ? err.message : "Generation failed.");
          const blocked = err instanceof ImageRequestError && err.code === "CONTENT_BLOCKED";
          setItems((current) =>
            current.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: blocked ? "blocked" : "error", error: message }
                : entry,
            ),
          );
          if (blocked) continue;
          setError(
            ui ? message : message + " Processing stopped; other queued images have not been submitted.",
          );
          break;
        }
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function exportCsv() {
    const rows = items.flatMap((item) =>
      item.status === "completed" && item.outputs
        ? [{ fileName: item.file.name, language: item.language || "", outputs: item.outputs }]
        : [],
    );
    if (!rows.length) return;
    const csv = descriptionCsv(rows);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "image-descriptions.csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const completed = items.filter((item) => item.status === "completed").length;
  const queued = items.filter((item) => item.status === "pending" || item.status === "error").length;
  // Signed-out visitors must sign in; signed-in accounts can generate while the balance covers an image.
  const signedOut = access !== null && !access.canBatch;
  const shortOfCredits =
    access !== null &&
    access.canBatch &&
    access.generationAvailable &&
    (access.remaining ?? 0) < CREDITS_PER_IMAGE;
  return (
    <>
      {signedOut && (
        <div role="status" className="page-notice">
          {t?.signIn ?? "Sign in with Google to process your queue."}{" "}
          <UserAuthButton loginLabel={ui?.login} />
        </div>
      )}
      <UsageNotice />
      {shortOfCredits && queued > 0 && (
        <div role="status" className="page-notice">
          {t?.insufficient ?? "Not enough credits for another image. Each completed image uses 10 credits."}
        </div>
      )}

      <div className="batch-layout" data-ui>
        <section className="batch-source" aria-label={ui?.upload ?? "Add images"}>
          <label
            aria-disabled={busy}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              addFiles(event.dataTransfer.files);
            }}
            className={"batch-upload" + (dragging ? " is-dragging" : "")}
          >
            <Upload size={28} strokeWidth={1.5} aria-hidden="true" />
            <strong>{ui?.upload ?? "Bring your images."}</strong>
            <span>{t?.batch ?? "Drop files here or browse your device."}</span>
            <input
              aria-label={ui?.upload ?? "Upload batch images"}
              aria-describedby="batch-file-limits"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={busy}
              onChange={(event) => {
                if (event.target.files) addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {error.includes(IMAGE_SIZE_ERROR) && <ImageSizeAlert details={error} />}
          <div>
            <h2>{t?.limit ?? "A few things to know."}</h2>
            <p id="batch-file-limits" className="page-note">
              {(t ? "JPG · PNG · WebP · GIF" : undefined) ??
                "Up to 50 images. JPG, PNG, WebP or GIF. 10 MB per image. GIF uses its first frame."}
            </p>
          </div>
          <p className="page-note">
            {t?.safety ?? "Generation includes an image safety check. Blocked images cost no credits."}{" "}
            <Link href={root + "/privacy"}>{ui?.privacy ?? "Image privacy"}</Link>
          </p>
        </section>

        <section className="batch-queue" aria-labelledby="queue-title">
          <div className="batch-queue-heading">
            <div>
              <h2 id="queue-title">{t?.queue ?? "Image queue"}</h2>
              <p aria-live="polite">
                {completed} / {items.length} {t?.done ?? "images completed"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => remove()}
              disabled={busy || !items.length}
              className="batch-clear"
            >
              {t?.clear ?? "Clear queue"}
            </button>
          </div>
          <div className="batch-tools">
            <div className="batch-language">
              <label htmlFor="batch-language">{ui?.output ?? "Output language"}</label>
              <LanguageSelect
                id="batch-language"
                value={language}
                disabled={busy}
                onChange={setLanguage}
                align="start"
              />
            </div>
            {chars.field}
            <button
              type="button"
              onClick={processQueue}
              disabled={chars.invalid || busy || !queued || !canGenerate}
              className="design-button"
            >
              {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {busy ? (ui?.busy ?? "Processing queue…") : (ui?.generate ?? "Generate descriptions")}
            </button>
            <button type="button" onClick={exportCsv} disabled={!completed || busy} className="quiet-button">
              <Download size={16} aria-hidden="true" />
              {t?.csv ?? "Export CSV"} ({completed})
            </button>
          </div>
          {error && !error.includes(IMAGE_SIZE_ERROR) && (
            <p role="alert" className="batch-error">
              {error}
            </p>
          )}
          {!items.length && (
            <div className="batch-empty">
              <h3>{t?.queue ?? "Your images, in order."}</h3>
              <p>
                {(ui ? [ui.alt, ui.short, ui.detailed, ui.social].join(" · ") : undefined) ??
                  "Add your images to build a queue. Each result will include alt text, a caption, a detailed description and social copy."}
              </p>
            </div>
          )}
          <ul className="batch-items">
            {items.map((item) => (
              <li key={item.id} className="batch-item">
                <div className="batch-item-source">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.preview} alt="" width={68} height={82} />
                  <div>
                    <p className="batch-item-name">{item.file.name}</p>
                    <p className="page-note">{(item.file.size / 1024 / 1024).toFixed(1)} MB</p>
                    <p className="batch-item-status" data-status={item.status} role="status">
                      {t && ui
                        ? {
                            pending: "…",
                            processing: ui.busy,
                            completed: t.done,
                            error: ui.error,
                            blocked: ui.blocked,
                          }[item.status]
                        : item.status}
                      {item.language ? " · " + displayLanguage(item.language) : ""}
                    </p>
                  </div>
                </div>
                <div className="batch-item-output">
                  {item.error && <p>{item.error}</p>}
                  {item.outputs ? (
                    <>
                      <p>
                        <strong>{ui?.alt ?? "Alt text"}: </strong>
                        {item.outputs.alt}
                      </p>
                      <p>
                        <strong>{ui?.short ?? "Caption"}: </strong>
                        {item.outputs.short}
                      </p>
                    </>
                  ) : (
                    <p className="page-note">
                      {item.status === "blocked"
                        ? (ui?.blocked ?? "No description generated.")
                        : ui
                          ? "…"
                          : "Description pending"}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  disabled={busy}
                  aria-label={(ui?.remove ?? "Remove") + " " + item.file.name}
                  className="batch-item-remove"
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

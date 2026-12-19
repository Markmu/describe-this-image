"use client";

import type { WorkspaceCopy } from "@/lib/i18n/layout";
import type { Labels } from "@/lib/i18n/messages";
import { locales, localizedPath } from "@/lib/i18n/routes";
import { useAccountText } from "@/components/account/AccountLocale";
import { ImageSizeAlert } from "@/components/ImageSizeAlert";
import { generationFailure } from "@/lib/image-client";
import { useGenerationAccess, UsageNotice } from "@/components/AuthProvider";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Copy, Upload } from "lucide-react";
import { LanguageSelect } from "@/components/LanguageSelect";
import { generateImageTask, ImageRequestError, remoteImage } from "@/lib/image-client";
import { IMAGE_TYPES, IMAGE_SIZE_ERROR, validateImageFile, type ImageTask } from "@/lib/image-input";
import { CREDITS_PER_IMAGE } from "@/lib/plans";
import styles from "./tools.module.css";

const actions = { prompt: "Create prompt", ocr: "Extract text", qa: "Ask question" };
const hints = {
  prompt: "Choose a reference image to turn its composition and lighting into a prompt.",
  ocr: "Choose a scan or photo. The transcription will keep the original language.",
  qa: "Choose an image and ask about a visible detail.",
};

type Answer = { text: string; language: string; question?: string };

function Result({ answer, task, ui }: { answer: Answer; task: ImageTask; ui?: Labels }) {
  const { language } = useAccountText();
  const [message, setMessage] = useState(ui?.copy ?? "Copy text");

  async function copy() {
    try {
      await navigator.clipboard.writeText(answer.text);
      setMessage(ui?.copied ?? "Copied");
    } catch {
      setMessage(ui?.error ?? "Select the text above to copy it manually.");
    }
  }

  return (
    <article className={styles.answer}>
      {answer.question && <h3>{answer.question}</h3>}
      {task !== "ocr" && <p className="desk-sheet-label">{language(answer.language)}</p>}
      <p dir="auto" className={task === "ocr" ? styles.transcript : "desk-result"}>
        {answer.text}
      </p>
      <button type="button" className="desk-copy" onClick={copy}>
        <Copy size={16} aria-hidden />
        <span role="status">{message}</span>
      </button>
    </article>
  );
}

export function ImageWorkspace({ task, copy }: { task: ImageTask; copy?: WorkspaceCopy }) {
  const ui = copy?.ui;
  const lang = copy?.lang ?? "en";
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<{ file: File; url: string }>();
  const [language, setLanguage] = useState<string>(locales[lang].output);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const { t } = useAccountText();
  const { usage, failed, enabled, confirm, updateBalance } = useGenerationAccess();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      pending.current?.abort();
    };
  }, []);

  useEffect(
    () => () => {
      if (source) URL.revokeObjectURL(source.url);
    },
    [source],
  );

  function select(file?: File) {
    if (pending.current) return;
    const problem = file && validateImageFile(file);
    setError(problem && problem !== IMAGE_SIZE_ERROR && ui ? ui.invalid : problem || "");
    setSource(file && !problem ? { file, url: URL.createObjectURL(file) } : undefined);
    setAnswers([]);
    setQuestion("");
  }

  async function loadUrl() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    try {
      const file = await remoteImage(url.trim(), controller.signal);
      controller.signal.throwIfAborted();
      pending.current = null;
      select(file);
      setUrl("");
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message === IMAGE_SIZE_ERROR
          ? IMAGE_SIZE_ERROR
          : (ui?.invalid ?? "Invalid URL"),
      );
    } finally {
      setLoading(false);
      pending.current = null;
    }
  }

  const depleted = usage?.remaining !== undefined && usage.remaining < CREDITS_PER_IMAGE;
  const ready = source && enabled && !busy && (task !== "qa" || question.trim());

  async function generate() {
    if (!ready || !source || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    const options = { task, language, question: task === "qa" ? question.trim() : undefined };
    try {
      if (!(await confirm()) || controller.signal.aborted) return;
      const result = await generateImageTask(source.file, options, controller.signal);
      if (controller.signal.aborted) return;
      const answer = { text: result.text, language: result.language, question: options.question };
      setAnswers((previous) => (task === "qa" ? [answer, ...previous] : [answer]));
      updateBalance(result.remaining);
      setQuestion("");
    } catch (reason) {
      if (reason instanceof ImageRequestError && reason.code === "CONTENT_BLOCKED") {
        setSource(undefined);
        setAnswers([]);
      }
      setError(
        generationFailure(reason, t) ??
          (ui
            ? reason instanceof ImageRequestError && reason.code === "CONTENT_BLOCKED"
              ? ui.blocked
              : ui.error
            : reason instanceof Error
              ? reason.message
              : "Generation failed. Please try again."),
      );
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="reading-desk" id="describer" aria-label={ui?.[task] ?? actions[task]}>
      <div className="desk-status">
        <p role="status">
          {usage
            ? ui
              ? ui.credits + " · " + usage.remaining
              : usage.remaining + " credits available"
            : failed
              ? "—"
              : (ui?.busy ?? "Checking credits…")}
        </p>
        <span>
          {ui ? (
            ui.cost + " · " + CREDITS_PER_IMAGE + " " + ui.credits
          ) : (
            <>
              {CREDITS_PER_IMAGE} credits per {task === "qa" ? "answer" : "image"}
            </>
          )}
        </span>
      </div>
      <div className="desk-grid">
        <div className="desk-source">
          <label
            className={source ? "desk-upload" : "desk-upload " + styles.empty}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (event.dataTransfer.files.length) select(event.dataTransfer.files[0]);
            }}
          >
            <Upload size={28} aria-hidden />
            <span>
              <strong>{ui ? ui.upload : source ? "Replace image" : "Drop an image or browse"}</strong>
              <span>JPG · PNG · WebP · GIF ≤ 10 MB</span>
            </span>
            <input
              aria-invalid={error === IMAGE_SIZE_ERROR}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              disabled={busy || loading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) select(file);
              }}
            />
          </label>
          {error === IMAGE_SIZE_ERROR && <ImageSizeAlert message={ui?.invalid} details={ui && "≤ 10 MB"} />}
          {copy && !source && (
            <form
              className="desk-url"
              onSubmit={(event) => {
                event.preventDefault();
                void loadUrl();
              }}
            >
              <input
                type="url"
                value={url}
                aria-label={copy.text.url}
                placeholder={copy.text.url}
                disabled={loading}
                onChange={(e) => setUrl(e.target.value)}
              />
              <button disabled={loading || !url.trim()}>{loading ? copy.ui.busy : copy.text.load}</button>
            </form>
          )}
          {source && (
            <figure className="desk-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={source.url}
                src={source.url}
                alt={ui?.upload ?? "Selected image"}
                onError={() => {
                  select();
                  setError(ui?.invalid ?? "Cannot preview this image. Choose another file.");
                }}
              />
              <figcaption>{source.file.name}</figcaption>
              <button className="desk-copy" disabled={busy || loading} onClick={() => select()}>
                {ui?.remove ?? "Remove image"}
              </button>
            </figure>
          )}
          <p className="desk-note">
            {copy?.t.safety ?? "Images go through a safety check."}{" "}
            <Link href={localizedPath(lang, "/privacy")}>{ui?.privacy ?? "Image privacy"}</Link>
          </p>
        </div>
        <form
          className="desk-output"
          onSubmit={(event) => {
            event.preventDefault();
            void generate();
          }}
        >
          {task !== "ocr" && (
            <div className="desk-language">
              <label htmlFor="tool-language">{ui?.output ?? "Write in"}</label>
              <LanguageSelect
                id="tool-language"
                value={language}
                disabled={busy || loading}
                onChange={setLanguage}
              />
            </div>
          )}
          {task === "qa" && (
            <label className={styles.question}>
              {ui?.question ?? "Your question"}
              <textarea
                required
                maxLength={500}
                rows={2}
                value={question}
                disabled={busy || loading}
                placeholder={ui?.question ?? "What stands out in the foreground?"}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <span>{question.length} / 500</span>
            </label>
          )}
          <button className="design-button desk-generate" type="submit" disabled={!ready}>
            <ArrowRight size={18} aria-hidden />
            {busy ? (ui?.busy ?? "Reading image…") : (ui?.[task] ?? actions[task])}
          </button>
          <UsageNotice />
          {depleted && (
            <p className="desk-note">
              {ui?.empty ?? <>You need {CREDITS_PER_IMAGE} credits for another request.</>}{" "}
              <Link className="underline" href={localizedPath(lang, "/pricing")}>
                {ui?.price ?? "See free and paid options"}
              </Link>
            </p>
          )}
          {error && error !== IMAGE_SIZE_ERROR && (
            <p role="alert" className="desk-error">
              {error}{" "}
              {/credit|quota/i.test(error) && (
                <Link href={localizedPath(lang, "/pricing")}>{ui?.price ?? "View plans"}</Link>
              )}
            </p>
          )}
          <div className={"desk-sheet " + styles.sheet} aria-live="polite" aria-busy={busy}>
            {busy && <div className="desk-skeleton" aria-hidden="true" />}
            {!busy && !answers.length && (
              <p className="desk-note" data-placeholder={!!source}>
                {copy ? copy.description : source ? "Your result will appear here." : hints[task]}
              </p>
            )}
            {answers.map((answer, index) => (
              <Result
                key={task === "qa" ? answers.length - index : answer.text}
                answer={answer}
                task={task}
                ui={ui}
              />
            ))}
          </div>
        </form>
      </div>
    </section>
  );
}

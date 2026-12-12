"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Upload, Copy, ArrowRight } from "lucide-react";
import {
  generateDescription,
  generateImageTask,
  ImageRequestError,
  remoteImage,
} from "@/lib/image-client";
import {
  IMAGE_TYPES,
  OUTPUT_MODES,
  validateImageFile,
  type OutputMode,
  type ImageOutputs,
} from "@/lib/image-input";
import { CREDITS_PER_IMAGE } from "@/lib/plans";
import { locales, type Tool, type Translation } from "@/lib/i18n/routes";
import type { Labels } from "@/lib/i18n/messages";
import styles from "./tools.module.css";

export function LocalWorkspace({
  task,
  ui,
  lang,
  sample,
}: {
  task: Tool;
  ui: Labels;
  lang: Translation;
  sample?: ImageOutputs;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [question, setQuestion] = useState("");
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState<string>(locales[lang].output);
  const [mode, setMode] = useState<OutputMode>(
    task === "alt" || task === "short" ? task : "detailed",
  );
  const [result, setResult] = useState<ImageOutputs>();
  const [answers, setAnswers] = useState<{ question: string; text: string }[]>(
    [],
  );
  const [usage, setUsage] = useState<{
    generationAvailable: boolean;
    remaining?: number;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const action =
    task === "prompt" || task === "qa" || task === "ocr" ? task : null;
  const cost = CREDITS_PER_IMAGE;
  const depleted = usage?.remaining !== undefined && usage.remaining < cost;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/usage", { cache: "no-store", signal: controller.signal })
      .then((r) => r.json())
      .then(setUsage)
      .catch(() => setUsage({ generationAvailable: false }));
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function select(next?: File) {
    if (pending.current) return;
    const invalid = next && validateImageFile(next);
    setError(invalid ? ui.invalid : "");
    setFile(invalid ? undefined : next);
    setPreview(next && !invalid ? URL.createObjectURL(next) : "");
    setResult(undefined);
    setAnswers([]);
    setQuestion("");
    setUrl("");
  }
  async function submit() {
    if (pending.current || !usage?.generationAvailable || depleted) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const source = file ?? (await remoteImage(url.trim(), controller.signal));
      if (!file) {
        setFile(source);
        setPreview(URL.createObjectURL(source));
        setUrl("");
        return;
      }
      if (action) {
        const answer = await generateImageTask(
          source,
          {
            task: action,
            language,
            question: action === "qa" ? question.trim() : undefined,
          },
          controller.signal,
        );
        setAnswers((old) => [
          { question, text: answer.text },
          ...(action === "qa" ? old : []),
        ]);
        setQuestion("");
        setUsage({ generationAvailable: true, remaining: answer.remaining });
      } else {
        const response = await generateDescription(
          source,
          language,
          false,
          controller.signal,
        );
        setResult(response.outputs);
        setUsage({ generationAvailable: true, remaining: response.remaining });
      }
    } catch (err) {
      if (err instanceof ImageRequestError && err.code === "CONTENT_BLOCKED") {
        setFile(undefined);
        setPreview("");
        setResult(undefined);
        setAnswers([]);
        setError(ui.blocked);
      } else setError(file ? ui.error : ui.invalid);
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  return (
    <section
      id="describer"
      className="reading-desk"
      aria-label={ui[action ?? "generate"]}
    >
      <div className="desk-status">
        <p role="status">
          {ui.credits} · {usage?.remaining ?? "…"}
        </p>
        <span>
          {ui.cost} · {cost} {ui.credits}
        </span>
      </div>
      <form
        className="desk-grid"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="desk-source">
          <label
            className={"desk-upload " + (file ? "" : styles.empty)}
            onDrop={(event) => {
              event.preventDefault();
              select(event.dataTransfer.files[0]);
            }}
            onDragOver={(event) => event.preventDefault()}
          >
            <Upload size={26} aria-hidden />
            <span>
              <strong>{ui.upload}</strong>
              <span>JPG · PNG · WebP · GIF ≤ 10 MB</span>
            </span>
            <input
              type="file"
              accept={IMAGE_TYPES.join(",")}
              disabled={busy}
              onChange={(event) => {
                const next = event.target.files?.[0];
                if (next) select(next);
                event.target.value = "";
              }}
            />
          </label>
          {sample && !file && !url && (
            <details className="space-y-3">
              <summary className="cursor-pointer underline">
                {ui.example}
              </summary>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/editorial/landscape.jpg"
                width={1600}
                height={1068}
                alt={sample.alt}
              />
              <div className="desk-formats">
                {OUTPUT_MODES.map((key) => (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={mode === key}
                    onClick={() => setMode(key)}
                  >
                    {ui[key]}
                  </button>
                ))}
              </div>
              <TextResult key={mode} text={sample[mode]} ui={ui} />
            </details>
          )}
          {!file && (
            <label className="flex gap-3 items-center">
              URL
              <input
                className="border-b p-2 min-w-0 flex-1"
                type="url"
                placeholder="https://…"
                value={url}
                disabled={busy}
                onChange={(event) => setUrl(event.target.value)}
              />
            </label>
          )}
          {file && preview && (
            <figure className="desk-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt={file.name}
                onError={() => {
                  select();
                  setError(ui.invalid);
                }}
              />
              <figcaption>{file.name}</figcaption>
              <button
                type="button"
                className="desk-copy"
                disabled={busy}
                onClick={() => select()}
              >
                {ui.remove}
              </button>
            </figure>
          )}
          <Link className="desk-note underline" href={`/${lang}/privacy`}>
            {ui.privacy}
          </Link>
        </div>
        <div className="desk-output">
          {task !== "ocr" && (
            <label className="desk-language">
              {ui.output}
              <select
                className="border p-2"
                value={language}
                disabled={busy}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {Object.values(locales).map((item) => (
                  <option key={item.tag} value={item.output} lang={item.tag}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {task === "qa" && (
            <label className={styles.question}>
              {ui.question}
              <textarea
                maxLength={500}
                rows={2}
                disabled={busy}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <span>{question.length} / 500</span>
            </label>
          )}
          {!action && (
            <div className="desk-formats">
              {OUTPUT_MODES.map((key) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={mode === key}
                  onClick={() => setMode(key)}
                >
                  {ui[key]}
                </button>
              ))}
            </div>
          )}
          <button
            className="design-button desk-generate"
            type="submit"
            disabled={
              busy ||
              !usage?.generationAvailable ||
              depleted ||
              (!file ? !url.trim() : task === "qa" && !question.trim())
            }
          >
            <ArrowRight size={18} aria-hidden />
            {busy
              ? ui.busy
              : !file && url
                ? ui.upload
                : ui[action ?? "generate"]}
          </button>
          {depleted && (
            <Link href={`/${lang}/pricing`}>
              {ui.empty} · {ui.price}
            </Link>
          )}
          {(error || (usage && !usage.generationAvailable)) && (
            <p className="desk-error" role="alert">
              {error || ui.error}
            </p>
          )}
          <div className={"desk-sheet " + styles.sheet} aria-live="polite">
            {result && (
              <TextResult key={result[mode]} text={result[mode]} ui={ui} />
            )}
            {answers.map((a, i) => (
              <article key={answers.length - i} className={styles.answer}>
                {a.question && <h3>{a.question}</h3>}
                <TextResult text={a.text} ui={ui} />
              </article>
            ))}
          </div>
        </div>
      </form>
    </section>
  );
}

function TextResult({ text, ui }: { text: string; ui: Labels }) {
  const [label, setLabel] = useState(ui.copy);
  return (
    <>
      <p className="desk-result whitespace-pre-wrap" dir="auto">
        {text}
      </p>
      <button
        type="button"
        className="desk-copy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setLabel(ui.copied);
          } catch {
            setLabel(ui.error);
          }
        }}
      >
        <Copy size={16} aria-hidden />
        {label}
      </button>
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Copy, Upload } from "lucide-react";
import { LanguageSelect } from "@/components/LanguageSelect";
import { generateImageTask, ImageRequestError } from "@/lib/image-client";
import { IMAGE_TYPES, validateImageFile, type ImageTask } from "@/lib/image-input";
import { CREDITS_PER_IMAGE } from "@/lib/plans";
import styles from "./tools.module.css";

const actions = { prompt: "Create prompt", ocr: "Extract text", qa: "Ask question" };
const hints = {
  prompt: "Choose a reference image to turn its composition and lighting into a prompt.",
  ocr: "Choose a scan or photo. The transcription will keep the original language.",
  qa: "Choose an image and ask about a visible detail.",
};

type Answer = { text: string; language: string; question?: string };
type Usage = { remaining?: number; generationAvailable: boolean; error?: string };

function Result({ answer, task }: { answer: Answer; task: ImageTask }) {
  const [message, setMessage] = useState("Copy text");

  async function copy() {
    try {
      await navigator.clipboard.writeText(answer.text);
      setMessage("Copied");
    } catch {
      setMessage("Select the text above to copy it manually.");
    }
  }

  return (
    <article className={styles.answer}>
      {answer.question && <h3>{answer.question}</h3>}
      {task !== "ocr" && <p className="desk-sheet-label">{answer.language}</p>}
      <p dir="auto" className={task === "ocr" ? styles.transcript : "desk-result"}>{answer.text}</p>
      <button type="button" className="desk-copy" onClick={copy}>
        <Copy size={16} aria-hidden /><span role="status">{message}</span>
      </button>
    </article>
  );
}

export function ImageWorkspace({ task }: { task: ImageTask }) {
  const [source, setSource] = useState<{ file: File; url: string }>();
  const [language, setLanguage] = useState("English");
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [usage, setUsage] = useState<Usage>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/usage", { cache: "no-store", signal: controller.signal })
      .then(response => response.json())
      .then(data => { if (!controller.signal.aborted) setUsage(data); })
      .catch(() => { if (!controller.signal.aborted) setUsage({ generationAvailable: false }); });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);

  useEffect(() => () => {
    if (source) URL.revokeObjectURL(source.url);
  }, [source]);

  function select(file?: File) {
    if (pending.current) return;
    const problem = file && validateImageFile(file);
    setError(problem || "");
    setSource(file && !problem ? { file, url: URL.createObjectURL(file) } : undefined);
    setAnswers([]);
    setQuestion("");
  }

  const depleted = usage?.remaining !== undefined && usage.remaining < CREDITS_PER_IMAGE;
  const ready = source && usage?.generationAvailable && !depleted && !busy && (task !== "qa" || question.trim());

  async function generate() {
    if (!ready || !source || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    const options = { task, language, question: task === "qa" ? question.trim() : undefined };
    try {
      const result = await generateImageTask(source.file, options, controller.signal);
      if (controller.signal.aborted) return;
      const answer = { text: result.text, language: result.language, question: options.question };
      setAnswers(previous => task === "qa" ? [answer, ...previous] : [answer]);
      setUsage({ generationAvailable: true, remaining: result.remaining });
      setQuestion("");
    } catch (reason) {
      if (reason instanceof ImageRequestError && reason.code === "CONTENT_BLOCKED") {
        setSource(undefined);
        setAnswers([]);
      }
      setError(reason instanceof Error ? reason.message : "Generation failed. Please try again.");
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="reading-desk" aria-label={actions[task]}>
      <div className="desk-status">
        <p role="status">{!usage ? "Checking credits…" : usage.generationAvailable
          ? usage.remaining + " credits available" : usage.error || "Generation unavailable. Reload to retry."}</p>
        <span>{CREDITS_PER_IMAGE} credits per {task === "qa" ? "answer" : "image"}</span>
      </div>
      <div className="desk-grid">
        <div className="desk-source">
          <label className={source ? "desk-upload" : "desk-upload " + styles.empty}
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
              event.preventDefault();
              if (event.dataTransfer.files.length) select(event.dataTransfer.files[0]);
            }}>
            <Upload size={28} aria-hidden />
            <span><strong>{source ? "Replace image" : "Drop an image or browse"}</strong>
              <span>JPG, PNG, WebP or GIF · up to 10 MB</span>
            </span>
            <input type="file" accept={IMAGE_TYPES.join(",")} disabled={busy}
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) select(file);
              }} />
          </label>
          {source && (
            <figure className="desk-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={source.url} src={source.url} alt="Selected image" onError={() => {
                select();
                setError("Cannot preview this image. Choose another file.");
              }} />
              <figcaption>{source.file.name}</figcaption>
              <button className="desk-copy" disabled={busy} onClick={() => select()}>Remove image</button>
            </figure>
          )}
          <p className="desk-note">Images go through a safety check. <Link href="/privacy">Image privacy</Link></p>
        </div>
        <form className="desk-output" onSubmit={event => { event.preventDefault(); void generate(); }}>
          {task !== "ocr" && (
            <div className="desk-language">
              <label htmlFor="tool-language">Write in</label>
              <LanguageSelect id="tool-language" value={language} disabled={busy} onChange={setLanguage} />
            </div>
          )}
          {task === "qa" && (
            <label className={styles.question}>Your question
              <textarea required maxLength={500} rows={2} value={question} disabled={busy}
                placeholder="What stands out in the foreground?"
                onChange={event => setQuestion(event.target.value)} />
              <span>{question.length} / 500</span>
            </label>
          )}
          <button className="design-button desk-generate" type="submit" disabled={!ready}>
            <ArrowRight size={18} aria-hidden />{busy ? "Reading image…" : actions[task]}
          </button>
          {depleted && <p className="desk-note">You need {CREDITS_PER_IMAGE} credits for another request. <Link className="underline" href="/pricing">See free and paid options</Link></p>}
          {error && <p role="alert" className="desk-error">{error} {/credit|quota/i.test(error) && <Link href="/pricing">View plans</Link>}</p>}
          <div className={"desk-sheet " + styles.sheet} aria-live="polite" aria-busy={busy}>
            {!answers.length && <p className="desk-note">{source ? "Your result will appear here." : hints[task]}</p>}
            {answers.map((answer, index) => (
              <Result key={task === "qa" ? answers.length - index : answer.text} answer={answer} task={task} />
            ))}
          </div>
        </form>
      </div>
    </section>
  );
}

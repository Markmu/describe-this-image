"use client";

import type { WorkspaceCopy } from "@/lib/i18n/layout";
import { locales, localizedPath } from "@/lib/i18n/routes";
import { useAccountText } from "@/components/account/AccountLocale";
import { ImageSizeAlert } from "@/components/ImageSizeAlert";
import { generationFailure } from "@/lib/image-client";
import { useGenerationAccess, UsageNotice } from "@/components/AuthProvider";
import styles from "./DescriberTool.module.css";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import Image from "next/image";
import Link from "next/link";
import { Upload, Copy, Check, LoaderCircle, ArrowRight } from "lucide-react";
import { SAMPLE_IMAGES, type SampleImage } from "@/data/samples";
import {
  OUTPUT_MODES,
  IMAGE_SIZE_ERROR,
  validateImageFile,
  type OutputMode,
  type ImageOutputs,
} from "@/lib/image-input";
import { useCharacterLimit } from "@/components/CharacterLimit";
import { LanguageSelect } from "@/components/LanguageSelect";
import { ACCOUNT_WELCOME_CREDITS, CREDITS_PER_IMAGE } from "@/lib/plans";
import { generateDescription, ImageRequestError, remoteImage } from "@/lib/image-client";

const labels: Record<OutputMode, string> = {
  detailed: "Detailed",
  short: "Caption",
  alt: "Alt text",
  social: "Social",
};
export type DescriberToolHandle = { browse: () => void; upload: (file: File) => void };

export function DescriberTool({
  initialMode = "detailed",
  fixedMode = false,
  initialSampleId,
  localeCopy: c,
  ref,
}: {
  initialMode?: OutputMode;
  fixedMode?: boolean;
  initialSampleId?: string | null;
  localeCopy?: WorkspaceCopy;
  ref?: Ref<DescriberToolHandle>;
}) {
  const { t, language: displayLanguage } = useAccountText();
  const ui = c?.ui;
  const lang = c?.lang ?? "en";
  const output = locales[lang].output;
  const sampleOutputs = (sample: SampleImage) =>
    c && sample.id === "landscape"
      ? c.landscape
      : {
          alt: t(sample.outputs.alt),
          short: t(sample.outputs.short),
          social: t(sample.outputs.social),
          detailed: t(sample.outputs.detailed),
        };

  const initialSample = initialSampleId === null ? null :
    SAMPLE_IMAGES.find((sample) => sample.id === initialSampleId) ?? SAMPLE_IMAGES[0];
  const [mode, setMode] = useState(initialMode);
  const [language, setLanguage] = useState<string>(output);
  const [source, setSource] = useState<{ image: string; name: string; file: File | null }>({
    image: initialSample?.fullUrl ?? "",
    name: initialSample?.title ?? "",
    file: null,
  });
  const [outputs, setOutputs] = useState<ImageOutputs | null>(initialSample ? sampleOutputs(initialSample) : null);
  const [outputLanguage, setOutputLanguage] = useState<string>(output);
  const [url, setUrl] = useState("");
  const [activity, setActivity] = useState<"loading" | "generating" | null>(null);
  const busy = activity !== null;
  const generating = activity === "generating";
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { usage, failed, enabled, confirm, updateBalance } = useGenerationAccess();
  const chars = useCharacterLimit(lang, busy);
  const busyRef = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const previewUrl = useRef<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultVersion = useRef(0);
  const pendingSample = useRef<SampleImage | null>(null);

  const picker = useRef<HTMLInputElement>(null);
  const desk = useRef<HTMLElement>(null);
  function upload(file: File) {
    loadFile(file);
    desk.current?.focus({ preventScroll: true });
    desk.current?.scrollIntoView({ block: "start" });
  }
  useImperativeHandle(ref, () => ({
    browse() {
      if (busyRef.current) desk.current?.scrollIntoView();
      else picker.current?.click();
    },
    upload,
  }));

  useEffect(() => {
    return () => {
      controller.current?.abort();
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    };
  }, []);

  function selectSample(sample: SampleImage) {
    if (busyRef.current) {
      pendingSample.current = sample;
      return;
    }
    resultVersion.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setSource({ image: sample.fullUrl, name: sample.title, file: null });
    setBlocked(false);
    setOutputs(sampleOutputs(sample));
    setOutputLanguage(output);
    setError("");
    setCopied(false);
  }
  function finishRequest() {
    busyRef.current = false;
    setActivity(null);
    const sample = pendingSample.current;
    pendingSample.current = null;
    if (sample) selectSample(sample);
  }
  function selectFile(file: File, name: string) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(file);
    resultVersion.current += 1;
    setSource({ image: previewUrl.current, name, file });
    setOutputs(null);
    setCopied(false);
    setBlocked(false);
  }
  function loadFile(file: File) {
    if (busyRef.current) return;
    const problem = validateImageFile(file);
    setError(problem && problem !== IMAGE_SIZE_ERROR && ui ? ui.invalid : (problem ?? ""));
    if (!problem) selectFile(file, file.name);
  }
  async function loadUrl(event: React.FormEvent) {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setActivity("loading");
    setError("");
    const cancel = new AbortController();
    controller.current = cancel;
    try {
      const file = await remoteImage(url, cancel.signal);
      cancel.signal.throwIfAborted();
      selectFile(file, "Linked image");
      setUrl("");
    } catch (err) {
      setError(
        err instanceof Error && err.message === IMAGE_SIZE_ERROR
          ? IMAGE_SIZE_ERROR
          : (ui?.invalid ?? (err instanceof Error ? err.message : "The image could not be loaded.")),
      );
    } finally {
      finishRequest();
    }
  }
  async function generate() {
    if (chars.invalid || !source.image || busyRef.current || blocked) return;
    busyRef.current = true;
    setActivity(failed ? "loading" : "generating");
    setError("");
    setCopied(false);
    controller.current = new AbortController();
    try {
      const signal = controller.current.signal;
      if (!(await confirm()) || signal.aborted) return;
      setActivity("generating");
      let file = source.file;
      if (!file) {
        const response = await fetch(source.image, { signal });
        if (!response.ok) throw new Error("The sample image could not be loaded.");
        file = new File([await response.blob()], source.name, { type: "image/jpeg" });
      }
      const result = await generateDescription(file, language, false, signal, chars.limit);
      resultVersion.current += 1;
      setOutputs(result.outputs);
      setOutputLanguage(result.language);
      setSource((current) => ({ ...current, file }));
      updateBalance(result.remaining);
    } catch (err) {
      if (err instanceof ImageRequestError && err.code === "CONTENT_BLOCKED") {
        resultVersion.current += 1;
        setOutputs(null);
        setBlocked(true);
      }
      setError(
        generationFailure(err, t) ??
          (ui
            ? err instanceof ImageRequestError && err.code === "CONTENT_BLOCKED"
              ? ui.blocked
              : ui.error
            : err instanceof Error
              ? err.message
              : "Generation failed. Please try again."),
      );
    } finally {
      finishRequest();
    }
  }
  async function copy() {
    if (!outputs) return;
    const version = resultVersion.current;
    try {
      await navigator.clipboard.writeText(outputs[mode]);
      if (version !== resultVersion.current) return;
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(ui?.error ?? "Clipboard access failed. Select and copy the description text.");
    }
  }

  const previewSample = SAMPLE_IMAGES.find((sample) => sample.fullUrl === source.image);
  const showPreviewError = () =>
    setError(ui?.invalid ?? "The image preview could not be loaded. Choose another image.");

  return (
    <section
      id="describer"
      ref={desk}
      tabIndex={-1}
      aria-label={ui?.generate ?? "Image description workspace"}
      className="reading-desk"
    >
      <div className="desk-status">
        <span>
          {ui?.offer ?? (
            <>
              {ACCOUNT_WELCOME_CREDITS} welcome credits with Google · 1 free image daily, subject to capacity
              · resets at 00:00 UTC
            </>
          )}
        </span>
      </div>
      <div className="desk-grid">
        <div className={source.image ? "desk-source" : `desk-source ${styles.empty}`}>
          <label
            className={"desk-upload" + (dragging ? " is-dragging" : "")}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) void loadFile(file);
            }}
          >
            <Upload size={26} aria-hidden="true" />
            <span>
              <strong>{ui?.upload ?? "Bring your image"}</strong>
              <span>{ui ? "JPG · PNG · WebP · GIF ≤ 10 MB" : "Drop a file or browse · up to 10 MB"}</span>
            </span>
            <input
              aria-label={ui?.upload ?? "Upload image"}
              aria-invalid={error === IMAGE_SIZE_ERROR}
              ref={picker}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (ref) upload(file);
                else loadFile(file);
              }}
            />
          </label>
          {error === IMAGE_SIZE_ERROR && <ImageSizeAlert message={ui?.invalid} details={ui && "≤ 10 MB"} />}
          <form onSubmit={loadUrl} className="desk-url">
            <label htmlFor="image-url" className="sr-only">
              {c?.text.url ?? "Public HTTPS image URL"}
            </label>
            <input
              id="image-url"
              type="url"
              placeholder={c?.text.url ?? "Or paste an image link"}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              disabled={busy}
            />
            <button disabled={busy || !url.trim()}>
              {c?.text.load ?? "Load"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
          {source.image && (
            <figure id="describer-preview" className="desk-preview" tabIndex={-1}>
              {previewSample ? (
                <Image
                  key={source.image}
                  src={source.image}
                  alt={sampleOutputs(previewSample).alt}
                  width={previewSample.width}
                  height={previewSample.height}
                  sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 1920px) 38vw, 730px"
                  onError={showPreviewError}
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={source.image}
                  src={source.image}
                  alt={ui?.upload ?? "Selected image preview"}
                  onError={showPreviewError}
                />
              )}
              <figcaption>
                {c
                  ? source.file
                    ? source.name === "Linked image"
                      ? c.text.url
                      : source.name
                    : ui?.example
                  : (source.file ? "Selected · " : "Sample · ") + source.name}
              </figcaption>
            </figure>
          )}
          <div className="desk-samples">
            <p>{ui?.example ?? "Or start with a sample"}</p>
            <div>
              {SAMPLE_IMAGES.map((sample, index) => (
                <button
                  key={sample.id}
                  onClick={() => selectSample(sample)}
                  disabled={busy}
                  aria-label={c?.text.photos[index] ?? "Preview " + sample.category}
                  aria-pressed={!source.file && source.image === sample.fullUrl}
                >
                  <Image
                    src={sample.fullUrl}
                    width={sample.width}
                    height={sample.height}
                    alt=""
                    sizes="(max-width: 760px) calc(25vw - 27px), (max-width: 1920px) 9vw, 175px"
                  />
                  <span>
                    {c
                      ? c.text.photos[index]
                      : sample.id === "product"
                        ? "Product"
                        : sample.id === "infographic"
                          ? "Charts"
                          : sample.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="desk-output">
          <div className="description-settings">
            <div className="desk-language">
              <label htmlFor="output-language">{ui?.output ?? "Write in"}</label>
              <LanguageSelect
                id="output-language"
                value={language}
                disabled={busy}
                onChange={(value) => {
                  setLanguage(value);
                  setCopied(false);
                }}
              />
            </div>
            {chars.field}
          </div>
          {!fixedMode && (
            <div className="desk-formats" aria-label={c?.t.formats ?? "Description format"}>
              {OUTPUT_MODES.map((key) => (
                <button
                  key={key}
                  aria-pressed={mode === key}
                  disabled={busy}
                  onClick={() => {
                    resultVersion.current += 1;
                    setMode(key);
                    setCopied(false);
                  }}
                >
                  {ui?.[key] ?? labels[key]}
                </button>
              ))}
            </div>
          )}
          <div data-ui className="desk-sheet" aria-busy={generating}>
            <p className="desk-sheet-label">
              {ui
                ? generating
                  ? ui.busy
                  : source.file || !source.image
                    ? c?.text.result
                    : ui.example
                : generating
                  ? "Generating description…"
                  : source.file || !source.image
                    ? "Your description"
                    : "Sample reading"}{" "}
              · {displayLanguage(outputs && !generating ? outputLanguage : language)}
            </p>
            {!generating && outputs && outputLanguage !== language && (
              <p className="desk-notice">
                {ui ? (
                  ui.output + " · " + displayLanguage(language) + " → " + ui.generate
                ) : (
                  <>
                    This result is in {outputLanguage}. Generate again to write in {language}.
                  </>
                )}
              </p>
            )}
            {generating ? (
              <div className="desk-skeleton" aria-hidden="true" />
            ) : (
              <p
                key={source.name + mode}
                className="desk-result"
                data-placeholder={!outputs}
                aria-live="polite"
              >
                {outputs?.[mode] ||
                  c?.text.placeholder ||
                  "An image is the beginning. Your words will appear here."}
              </p>
            )}
            <button
              onClick={copy}
              disabled={!outputs || busy}
              className="desk-copy"
              aria-label={copied ? (ui?.copied ?? "Copied to clipboard") : (ui?.copy ?? "Copy text")}
            >
              {copied ? <Check size={17} /> : <Copy size={17} />}
              <span role="status">
                {copied ? (ui?.copied ?? "Copied to clipboard") : (ui?.copy ?? "Copy text")}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={generate}
            disabled={chars.invalid || !source.image || busy || blocked || !enabled}
            className="design-button desk-generate"
          >
            {busy ? <LoaderCircle className="animate-spin" size={19} /> : <ArrowRight size={19} />}{" "}
            {generating ? (ui?.busy ?? "Finding the words…") : (ui?.generate ?? "Generate description")}
            <span>
              {CREDITS_PER_IMAGE} {ui?.credits ?? "credits"}
            </span>
          </button>
          {!usage && !failed && (
            <p role="status" className="desk-note">
              {ui?.busy ?? "Checking generation availability…"}
            </p>
          )}
          <UsageNotice />
          {usage?.generationAvailable && usage.remaining < CREDITS_PER_IMAGE && (
            <p className="desk-note">
              {ui?.empty ?? "Not enough credits."}{" "}
              <Link className="underline" href={localizedPath(lang, "/pricing")}>
                {ui?.price ?? "View plans"}
              </Link>
            </p>
          )}
          {error && error !== IMAGE_SIZE_ERROR && (
            <p role="alert" className="desk-error">
              {error}{" "}
              {/credit|quota|Pro/.test(error) && (
                <Link href={localizedPath(lang, "/pricing")}>{ui?.price ?? "View plans"}</Link>
              )}
            </p>
          )}
          <p className="desk-note">
            {c ? (
              <>
                {c.ui.check}
                <br />
                {c.t.safety}
              </>
            ) : (
              <>
                JPG, PNG, WebP & GIF. Review every draft before use.
                <br />
                Generation includes an image safety check.
              </>
            )}{" "}
            <Link href={localizedPath(lang, "/privacy")}>{ui?.privacy ?? "Image privacy"}</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useAccountText } from "@/components/account/AccountLocale";
import type { WorkspaceCopy } from "@/lib/i18n/layout";
import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { SAMPLE_IMAGES } from "@/data/samples";

const formats = { alt: "Alt text", short: "Caption", detailed: "Detailed" };
type Format = keyof typeof formats;
const formatKeys = Object.keys(formats) as Format[];

export function ReadingMasthead({
  onUpload,
  onFile,
  copy,
}: {
  copy?: WorkspaceCopy;
  onUpload: () => void;
  onFile: (file: File) => void;
}) {
  const { t } = useAccountText();
  const [selected, setSelected] = useState(1);
  const [format, setFormat] = useState<Format>("alt");
  const [copied, setCopied] = useState("");
  const [failed, setFailed] = useState(false);
  const sample = SAMPLE_IMAGES[selected];
  const examples = SAMPLE_IMAGES.map((item) =>
    copy && item.id === "landscape" ? copy.landscape : item.outputs,
  );
  const text = t(examples[selected][format]);
  const copyLabel = copied === text ? (copy?.ui.copied ?? "Copied") : (copy?.ui.copy ?? "Copy text");

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section
      data-home-hero
      className="reading-hero"
      aria-labelledby="home-title"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <div className="hero-copy">
        <h1 id="home-title">
          {copy ? copy.title : (
            <>
              <span>Describe </span>
              <span>this image</span>
            </>
          )}
        </h1>
        <p>{copy?.description ?? "Upload an image and get AI-generated alt text, captions, and detailed descriptions you can copy and use."}</p>
        <button type="button" className="design-button" onClick={onUpload}>
          {copy?.ui.upload ?? "Upload an image"} <ArrowUpRight size={20} aria-hidden="true" />
        </button>
        <small>{copy?.text.trial ?? "3 free images. No sign-up required."}</small>
      </div>
      <div className="hero-demo">
        <Image
          src={sample.fullUrl}
          width={sample.width}
          height={sample.height}
          alt={t(examples[selected].alt)}
          sizes="(max-width: 760px) 95vw, 47vw"
          loading="eager"
          fetchPriority="high"
        />
        <div className="hero-options">
          {SAMPLE_IMAGES.map((item, index) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={selected === index}
              onClick={() => {
                setSelected(index);
                setCopied("");
                setFailed(false);
              }}
            >
              {copy?.text.photos[index] ?? ["Portrait", "Landscape", "Product", "Charts"][index]}
            </button>
          ))}
        </div>
        <div className="hero-formats">
          {formatKeys.map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={format === key}
              onClick={() => {
                setFormat(key);
                setCopied("");
                setFailed(false);
              }}
            >
              {copy?.ui[key] ?? formats[key]}
            </button>
          ))}
          <button type="button" onClick={copyText} aria-label={copyLabel} title={copyLabel}>
            {copied === text ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
        <p className="hero-result" aria-live="polite" aria-atomic="true">
          {examples.map((outputs, index) =>
            formatKeys.map((key) => (
              <span
                key={SAMPLE_IMAGES[index].id + "-" + key}
                aria-hidden={selected !== index || format !== key}
              >
                {t(outputs[key])}
              </span>
            )),
          )}
        </p>
        {failed && <small role="alert">{copy?.ui.error ?? "Select the text to copy it manually."}</small>}
      </div>
    </section>
  );
}

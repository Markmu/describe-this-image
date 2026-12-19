"use client";
import { useAccountText } from "@/components/account/AccountLocale";
import type { WorkspaceCopy } from "@/lib/i18n/layout";
import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, ArrowDown } from "lucide-react";
import { SAMPLE_IMAGES, type SampleImage } from "@/data/samples";

const contactPhotoSizes = [
  "(max-width: 760px) 29vw, 21vw",
  "(max-width: 760px) 71vw, 30vw",
  "(max-width: 760px) 42vw, 16vw",
  "(max-width: 760px) 29vw, 13vw",
];

export function ReadingMasthead({
  onSelectSample,
  copy,
}: {
  copy?: WorkspaceCopy;
  onSelectSample: (sample: SampleImage) => void;
}) {
  const { t } = useAccountText();
  const [selected, setSelected] = useState(1);
  return (
    <section className="reading-hero" aria-labelledby="home-title">
      <div className="contact-sheet">
        {SAMPLE_IMAGES.map((sample, index) => (
          <a
            key={sample.id}
            href="#describer-preview"
            className={"contact-photo contact-photo-" + index + (selected === index ? " is-selected" : "")}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              setSelected(index);
              onSelectSample(sample);
            }}
          >
            <Image
              src={sample.fullUrl}
              width={sample.width}
              height={sample.height}
              alt=""
              sizes={contactPhotoSizes[index]}
              loading="eager"
              fetchPriority={index === 1 ? "high" : undefined}
            />
            <span>
              {copy?.text.photos[index] ?? ["Portrait", "Landscape", "Product", "Charts"][index]}
              <ArrowUpRight size={18} aria-hidden="true" />
            </span>
          </a>
        ))}
        <a href="#describer" className="contact-word">
          <span>{copy?.text.look ?? "Look closer."}</span>
          <p>
            {copy?.text.story ?? (
              <>
                There’s a story
                <br />
                in what you see.
              </>
            )}
          </p>
          <ArrowDown size={30} aria-hidden="true" />
        </a>
      </div>
      <div className="hero-copy">
        <div className="hero-note">
          <p>
            {copy?.description ?? "An AI image describer for alt text, captions, and detailed descriptions."}
          </p>
          <a href="#describer" className="design-button">
            {copy?.ui.generate ?? "Describe an image"} <ArrowUpRight size={20} aria-hidden="true" />
          </a>
          <span>
            {copy?.ui.offer ??
              "3 free images without login. Sign in for 50 welcome credits and 1 free image daily."}
          </span>
        </div>
        <h1 id="home-title">
          {copy ? (
            copy.title
          ) : (
            <>
              <span>
                <span>Describe </span>
              </span>
              <span>
                <span>this image</span>
              </span>
            </>
          )}
        </h1>
      </div>
      <div className="image-reading" aria-live="polite">
        <p>{copy?.ui.short ?? "One way to read this image"}</p>
        <p key={selected}>
          {copy && selected === 1 ? copy.landscape.short : t(SAMPLE_IMAGES[selected].outputs.short)}
        </p>
        <span>{copy?.ui.example ?? "Example text"}</span>
      </div>
    </section>
  );
}

import Image from "next/image";
import type { ReactNode } from "react";
import { PageIntro } from "@/components/PageIntro";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { SAMPLE_IMAGES } from "@/data/samples";
import type { publicPages } from "@/lib/public-pages";
import styles from "./tools.module.css";

type Props = {
  path: keyof typeof publicPages;
  title: string;
  intro: string;
  heading: string;
  note: string;
  sampleId?: string;
  output?: "short" | "alt";
  faq: [string, string][];
  guide?: ReactNode;
  children: ReactNode;
};

export function ToolPage({ path, title, intro, heading, note, sampleId, output, faq, guide, children }: Props) {
  const sample = SAMPLE_IMAGES.find(image => image.id === sampleId);
  return (
    <main id="main-content" className="reading-page">
      <PublicBreadcrumbs trail={["/", path]} />
      <PageIntro title={title} compact><p>{intro}</p></PageIntro>
      {children}
      <div className="description-content">
        <section aria-labelledby="example-title">
          <h2 id="example-title">{heading}</h2>
          <div className="description-example">
            {sample ? (
              <figure>
                <Image src={sample.fullUrl} alt={sample.outputs.alt} width={sample.width}
                  height={sample.height} sizes="(max-width: 760px) 90vw, 412px" />
                <figcaption>{sample.title}</figcaption>
              </figure>
            ) : (
              <figure className={styles.receipt}>
                <strong>Maple Café</strong>
                <span>Tea <b>3.00</b></span>
                <span>Toast <b>4.50</b></span>
                <span>Total <b>7.50</b></span>
              </figure>
            )}
            <dl>
              {sample && output && <div><dt>Draft</dt><dd>{sample.outputs[output]}</dd></div>}
              {!sample && <div><dt>Extracted text</dt><dd>Maple Café<br />Tea 3.00<br />Toast 4.50<br />Total 7.50</dd></div>}
              <div>
                <dt>{output ? "Editing for context" : sample ? "Sample result" : "Accuracy check"}</dt>
                <dd>{note}</dd>
              </div>
            </dl>
          </div>
        </section>
        {guide}
        <section className="description-faq" aria-labelledby="questions-title">
          <h2 id="questions-title">Frequently asked questions</h2>
          {faq.map(([question, answer]) => (
            <details key={question}><summary>{question}</summary><p>{answer}</p></details>
          ))}
        </section>
      </div>
    </main>
  );
}

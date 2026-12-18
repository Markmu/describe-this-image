import Image from "next/image";
import type { SampleImage } from "@/data/samples";

export function DescriptionExample({
  sample,
  labels,
}: {
  sample: SampleImage;
  labels?: Record<keyof SampleImage["outputs"], string>;
}) {
  return (
    <div className="description-example">
      <figure>
        <Image
          src={sample.fullUrl}
          alt={sample.outputs.alt}
          width={sample.width}
          height={sample.height}
          sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1100px) 36vw, 412px"
        />
        <figcaption>{sample.title}</figcaption>
      </figure>
      <dl>
        <div>
          <dt>{labels?.alt ?? "Alt text"}</dt>
          <dd>{sample.outputs.alt}</dd>
        </div>
        <div>
          <dt>{labels?.short ?? "Caption"}</dt>
          <dd>{sample.outputs.short}</dd>
        </div>
        <div>
          <dt>{labels?.detailed ?? "Detailed description"}</dt>
          <dd>{sample.outputs.detailed}</dd>
        </div>
        <div>
          <dt>{labels?.social ?? "Social caption"}</dt>
          <dd>{sample.outputs.social}</dd>
        </div>
      </dl>
    </div>
  );
}

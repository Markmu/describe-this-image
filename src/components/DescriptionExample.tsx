import Image from "next/image";
import type { SampleImage } from "@/data/samples";

export function DescriptionExample({ sample }: { sample: SampleImage }) {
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
        <div><dt>Alt text</dt><dd>{sample.outputs.alt}</dd></div>
        <div><dt>Caption</dt><dd>{sample.outputs.short}</dd></div>
        <div><dt>Detailed description</dt><dd>{sample.outputs.detailed}</dd></div>
        <div><dt>Social caption</dt><dd>{sample.outputs.social}</dd></div>
      </dl>
    </div>
  );
}

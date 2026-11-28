import Image from "next/image";
import { DescriberTool } from "@/components/DescriberTool";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { SAMPLE_IMAGES } from "@/data/samples";
import { Sparkles, CheckCircle2 } from "lucide-react";

import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/describe-this-image-in-detail");

const example = SAMPLE_IMAGES.find(image => image.id === "infographic")!;

export default function DescribeInDetailPage() {
  const deepExamples = [
    {
      title: "Fine Art & Oil Paintings",
      desc: "Describe visible colors, composition, and brushwork. Check artist names, dates, and historical context against a trusted source."
    },
    {
      title: "Human Portraits & Fashion",
      desc: "Describe visible clothing, posture, and surroundings. Avoid inferring identity, sensitive traits, or intent from appearance."
    },
    {
      title: "Technical Diagrams & UI",
      desc: "Use a draft to explain a diagram or screen layout. Verify small text, labels, numbers, and relationships against the original."
    },
    {
      title: "Architectural & Real Estate",
      desc: "Describe the visible layout, lighting, and furnishings. A photograph cannot establish exact measurements or construction materials."
    }
  ];

  return (
    <main id="main-content" className="bg-gray-50 min-h-screen py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <PublicBreadcrumbs trail={["/", "/describe-this-image-in-detail"]} />

        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/60 text-blue-700 text-xs font-semibold">
            <Sparkles aria-hidden="true" className="w-3.5 h-3.5" />
            <span>Detailed Descriptions</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Describe This Image in Detail
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Compare a caption with a detailed description of the same image, then use the tool to draft and check a description of your own.
          </p>
        </div>

        {/* Dedicated Tool with Detailed Mode Locked */}
        <DescriberTool initialMode="detailed" fixedMode initialSampleId={example.id} />

        <section id="detailed-example" aria-labelledby="detailed-example-title" className="scroll-mt-24 space-y-4 rounded-2xl bg-blue-900 p-6 text-white sm:p-8">
          <h2 id="detailed-example-title" className="text-xl font-bold">One image, two descriptions</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <figure>
              <Image src={example.fullUrl} alt={example.outputs.alt}
                width={example.width} height={example.height}
                sizes="(max-width: 767px) calc(100vw - 80px), (max-width: 1280px) 42vw, 532px"
                className="h-auto w-full rounded-xl" />
              <figcaption className="mt-2 text-sm text-blue-100">{example.title}</figcaption>
            </figure>
            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <h3 className="font-semibold">Short caption</h3>
                <p>{example.outputs.short}</p>
              </div>
              <div>
                <h3 className="font-semibold">Detailed description</h3>
                <p>{example.outputs.detailed}</p>
              </div>
              <div>
                <h3 className="font-semibold">What to check against the image</h3>
                <ol className="list-decimal space-y-1 pl-5">
                  <li>Check the subject and setting. The interface appears on a computer screen.</li>
                  <li>Verify the added details. The cyan bars, line graphs, and plant are visible.</li>
                  <li>Leave out metric names and values. Use the source dashboard to verify labels and numbers.</li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* Key Features of Detailed Mode */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-6">
          <div className="max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
              What to Include and Check
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-gray-600">
              Use these prompts to review a detailed draft. The image may not contain enough information to answer every question.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {deepExamples.map((item, index) => (
              <div key={index} className="p-5 rounded-xl border border-gray-100 bg-gray-50/60 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-gray-900 text-sm mb-2 flex items-center gap-2">
                    <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-emerald-600 shrink-0" />
                    {item.title}
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </main>
  );
}


import Image from "next/image";
import Link from "next/link";
import { DescriberTool } from "@/components/DescriberTool";
import { PageIntro } from "@/components/PageIntro";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { SAMPLE_IMAGES } from "@/data/samples";
import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/describe-this-image-in-detail");

const example = SAMPLE_IMAGES.find(image => image.id === "infographic")!;

export default function DescribeInDetailPage() {
  return (
    <main id="main-content" className="reading-page">
      <PublicBreadcrumbs trail={["/", "/describe-this-image-in-detail"]} />
      <PageIntro title="Describe this image in detail" compact>
        <p>Draft an image description in detail, from the subject and setting to the smaller features that matter. Compare a caption with a longer description of the same photo and check each claim against the source.</p>
      </PageIntro>
      <DescriberTool initialMode="detailed" fixedMode initialSampleId={example.id} />

      <div className="description-content">
        <section id="detailed-example" aria-labelledby="detailed-example-title">
          <h2 id="detailed-example-title">One image, two descriptions</h2>
          <p>A caption identifies the scene. The detailed version helps someone picture the chart layout and the setting around the screen. Read both with the source photo and note what the longer version makes easier to visualize.</p>
          <div className="description-example">
            <figure>
              <Image
                src={example.fullUrl}
                alt={example.outputs.alt}
                width={example.width}
                height={example.height}
                sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1100px) 36vw, 412px"
              />
              <figcaption>{example.title}</figcaption>
            </figure>
            <dl>
              <div><dt>Short caption</dt><dd>{example.outputs.short}</dd></div>
              <div><dt>Detailed description</dt><dd>{example.outputs.detailed}</dd></div>
              <div>
                <dt>What the photograph supports</dt>
                <dd>The cyan bars, line graphs, panels and plant are visible. The metric names and values call for the source dashboard or a closer image.</dd>
              </div>
            </dl>
          </div>
        </section>

        <section aria-labelledby="detail-method-title">
          <h2 id="detail-method-title">How to describe an image in detail</h2>
          <div className="description-topic">
            <h3>Name the subject and setting</h3>
            <div>
              <p>Begin with one sentence that identifies the subject and locates it in the scene. Here, a computer screen displays a dashboard. That gives the reader a frame for the charts and prevents the photo from being confused with a screenshot or a direct copy of the dashboard data.</p>
              <p>When a photo contains several objects, choose the main subject based on the task. A product description can open with the item being sold. An editorial description of the same photo might open with the arrangement of the objects and their relationship to the setting.</p>
            </div>
          </div>
          <div className="description-topic">
            <h3>Describe the arrangement in detail</h3>
            <div>
              <p>Move through the scene in a consistent order. Start with the largest element, then describe nearby details and move to the background. In the sample, the dark dashboard fills most of the view, and the plant and light background sit beyond the screen. A reader can place each detail as it is introduced.</p>
              <p>Use visible relationships such as above, beside, in front of or along the edge. Group details that belong to the same object. Reserve exact counts for elements you can count with confidence. If cropping hides part of an item, describe the visible part and leave the rest open.</p>
            </div>
          </div>
          <div className="description-topic">
            <h3>Verify the details that carry meaning</h3>
            <div>
              <p>Zoom in on text, numbers, symbols and labels. A tall bar can be a visible feature without revealing a metric or its value. If the goal is to explain a trend or report performance, use the source data to identify what the plot measures and add the verified values.</p>
              <p>Check the same way for a clothing material, a room dimension or the date of an artwork. A photo can show texture, placement or a label. Product records, floor plans or catalog notes supply measurements, names and dates. Where the source is incomplete, state what the photo shows and choose wording that fits the evidence.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="detail-context-title">
          <h2 id="detail-context-title">What to include for different images</h2>
          <div className="description-topic">
            <h3>Artwork and illustrations</h3>
            <div>
              <p>Describe composition, color and visible marks. A useful draft might identify a figure near the center, a darker band along the bottom and broad strokes across the sky. Keep the artist’s name, the medium and the date tied to a catalog entry when those details matter. Give any interpretation a separate sentence with its source.</p>
            </div>
          </div>
          <div className="description-topic">
            <h3>Portraits and fashion</h3>
            <div>
              <p>Focus on pose, lighting, clothing and visible accessories. Name the garment features that help a reader recognize a look, such as a wide collar or buttons set in two rows. For an editorial portrait, mention what is in the frame and how the light falls. Use confirmed names and roles from the caption or assignment notes.</p>
            </div>
          </div>
          <div className="description-topic">
            <h3>Diagrams and interfaces</h3>
            <div>
              <p>Orient the reader with the overall layout, then name the parts in an order that supports the task. A control panel could have filters along the top and results beneath them. For a process diagram, trace the arrows and verify each label. If an image shows a step in a workflow, identify the visible state of the controls from the source.</p>
            </div>
          </div>
          <div className="description-topic">
            <h3>Rooms and buildings</h3>
            <div>
              <p>Describe how objects and openings relate to each other. A sofa beside a window gives the reader a clearer idea of the room than a list of its furnishings. Call out visible light, floor finish or furniture when it helps explain the layout. Use listing information or measurements for dimensions, materials and the floor plan.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="detail-rewrite-title">
          <h2 id="detail-rewrite-title">Revise a draft sentence by sentence</h2>
          <p>Suppose a first draft describes the dashboard as showing strong sales growth. Return to the photo and ask whether the labels identify a sales metric, whether a time period is visible, and whether the plotted series can be read in order. The visible shapes support a description of the interface. A conclusion about performance needs those missing data points.</p>
          <p>Start the revision with the observable subject. “A computer screen displays an analytics dashboard.” The next sentence can place its visual features. “Cyan bars and line graphs appear against a dark background, with small text panels between them.” Finish with the relevant scene detail or reading limit. “A plant is visible above the screen. The chart labels are too small to read in this view.”</p>
          <p>If this photo illustrates an article about dashboard design, the arrangement, contrast and framing give the reader enough to follow the discussion. For a report about sales, use a verified table or a clearer view of the dashboard to give the values and time period. Keep that data explanation beside the photo description so a reader can tell which information comes from each source.</p>
          <p>Use the same check for captions you expand into descriptions. Ask what the extra sentence lets a reader locate, compare or understand. If it restates the caption, replace it with a relevant observation.</p>
        </section>

        <section aria-labelledby="detail-review-title">
          <h2 id="detail-review-title">Review the draft next to the photo</h2>
          <p>Read each sentence with the image open. Find the detail it describes, check any external fact against its source, and remove guesses that add no value to the reader’s task. If the description repeats the same object in several sentences, bring those observations together and keep the strongest detail.</p>
          <p>Consider where the reader will encounter the text. Put a long description near an image when it helps someone understand the scene or work with the information. On a page with limited space, use a concise alt description or caption and link to an expanded description where the reader can find it.</p>
          <p>For a chart, try the <Link href="/blog/pte-describe-image-practice">PTE speaking exercises</Link>. For a product photo, use the <Link href="/blog/etsy-listing-photo-descriptions">Etsy listing examples</Link> to choose which details to describe.</p>
          <p>Compare <Link href="/ai-image-description">AI image description formats</Link> for a shorter output, or <Link href="#describer">describe your own image in detail</Link> with the tool on this page.</p>
        </section>
      </div>
    </main>
  );
}

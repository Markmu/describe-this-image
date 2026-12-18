import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DescriberTool } from "@/components/DescriberTool";
import { PageIntro } from "@/components/PageIntro";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { SAMPLE_IMAGES } from "@/data/samples";
import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/how-to-use");

const chapters = [
  ["subject", "The subject"],
  ["setting", "The setting"],
  ["light", "Light & detail"],
  ["format", "Your format"],
  ["alt-text", "Writing alt text"],
  ["review", "Review the description"],
  ["upload-help", "Upload help"],
  ["try-image-describer", "Try the image describer"],
];
const formats = [
  ["Detailed", "A fuller account of the scene and its subjects.", "landscape", "detailed"],
  ["Caption", "A short line for a gallery, a post or an introduction.", "portrait", "short"],
  ["Alt text", "The information this image contributes to the page around it.", "product", "alt"],
  ["Social", "A draft to adapt to your voice and the place you share it.", "infographic", "social"],
] as const;

export default function HowToUsePage() {
  const example = SAMPLE_IMAGES.find(image => image.id === "landscape")!;
  return <main id="main-content" className="reading-page guide-page">
    <PublicBreadcrumbs trail={["/", "/how-to-use"]} />
    <PageIntro title={<>How to describe<br />a picture</>}>
      <p>A practical guide to image descriptions. Start with what is visible, then find the words that fit.</p>
      <a href="#try-image-describer" className="design-button">Try the image describer <ArrowUpRight size={18} aria-hidden="true" /></a>
    </PageIntro>

    <figure className="guide-example">
      <Image src={example.fullUrl} alt={example.outputs.alt}
        width={example.width} height={example.height}
        loading="eager" fetchPriority="high"
        sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1920px) 53vw, 1020px" />
      <figcaption><blockquote>{example.outputs.short}</blockquote><p>A sample caption. Subject, setting and visible light give the image its shape.</p></figcaption>
    </figure>

    <div className="guide-layout">
      <aside className="guide-index"><p>In this guide</p><nav aria-label="Guide chapters">{chapters.map(([id, label]) => <a href={"#" + id} key={id}>{label}<ArrowUpRight size={14} aria-hidden="true" /></a>)}</nav></aside>
      <article className="guide-chapters" aria-label="Image description guide">
        <section id="subject">
          <h2>Start with the subject.</h2>
          <p>Name the main subject. It could be a person, object, animal or landscape. Describe visible actions and positions before adding background details.</p>
          <p>In the example, the river is the starting point. The trees and cliffs tell us how it sits within the scene. A useful description gives readers that relationship.</p>
          <p>Try this opening pattern with a photograph of a person or object. Name the subject, then add a verb or position that helps the reader place it. “A cyclist stands beside a red bicycle” tells us what to look for and where the two subjects are in relation to each other. If the story is about the bicycle, putting it first would make sense. Choose the subject based on what the image is there to explain.</p>
          <p>Use names or roles from the caption or source material when you have them. A visible apron identifies what someone is wearing. A verified caption can identify their role in the scene.</p>
        </section>

        <section id="setting">
          <h2>Give it a setting.</h2>
          <p>Describe what surrounds the subject, such as a room, street or mountain trail. Use positions and distances to connect the details.</p>
          <p>Avoid guessing a location, date or time of day from appearance. A mountain valley can remain a mountain valley when the image does not tell you its name.</p>
          <p>For the river photo, the foreground rocks give the river an edge, and trees trace the banks toward the cliffs. A foreground-to-background reading order helps when a scene has depth. In a room photo, start with the main piece of furniture and describe what sits beside or behind it. For a group portrait, left to right can help separate people who are standing at the same distance.</p>
          <p>Choose relationships that make the layout clear. “Behind the desk” conveys something a reader can picture. A list of objects gives the reader fewer clues about how those objects fit together.</p>
        </section>

        <section id="light">
          <h2>Notice light and detail.</h2>
          <p>Look at visible colors, shadows and textures. The example has warm light across the sky and cliffs, with a darker valley below.</p>
          <p>Look for the direction of the light. A shadow that falls behind a subject can help show where it sits in the frame, while a bright edge can make its outline easier to see.</p>
          <p>Light and texture can distinguish two pictures of the same subject. In a portrait, the color of the background and the light falling across the face can explain the appearance of the image. In a clothing photo, stitching or a visible seam can help identify the view. In a picture of a building, shadow along a doorway can help explain its shape.</p>
          <p>For a product photo, describe a dark watch face or a pale strap when those features help the reader recognize the item. Check the product records for the material or model if the listing needs those details.</p>
        </section>

        <section id="format">
          <h2>Choose words that fit.</h2>
          <p>A scene, a gallery and a product page ask different things of a description. Choose the format for the place your words will be read, then review the draft beside the image.</p>
          <p>For the river photo, a caption can name the subject and setting in one sentence. A detailed description can add the rocks in front, the wooded banks and the light on the cliffs. For a social post, let the caption express why you are sharing the image and use the image description field for the visual information a reader needs.</p>
          <dl className="guide-formats">
            {formats.map(([name, description, sampleId, mode]) => {
              const sample = SAMPLE_IMAGES.find(image => image.id === sampleId)!;
              return (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    <figure>
                      <Image src={sample.fullUrl} alt={sample.outputs.alt}
                        width={sample.width} height={sample.height}
                        sizes="(max-width: 760px) calc(100vw - 84px), (max-width: 1920px) 14vw, 270px" />
                      <figcaption><p>{description}</p><blockquote>{sample.outputs[mode]}</blockquote></figcaption>
                    </figure>
                  </dd>
                </div>
              );
            })}
          </dl>
          <p><Link href="/ai-image-description">Compare the four image description formats and their uses.</Link></p>
        </section>

        <section id="alt-text">
          <h2>Write alt text in context.</h2>
          <p>Describe what the image contributes to the page. A product image, a linked icon and a decorative image serve different purposes. An empty alt attribute may be appropriate for a decorative image that adds no information.</p>
          <p>There is no universal 125-character requirement. Keep the description concise and include the information readers need. Charts may need a longer explanation alongside the image. A draft from the <Link href="/alt-text-generator">alt text generator</Link> does not establish accessibility compliance.</p>
          <p>Read the page around the image before you write. When the heading gives the product name, use the alt text to distinguish front and rear views. See the <Link href="/blog/shopify-product-image-alt-text">Shopify product photo examples</Link> for a gallery with multiple angles. A photo in a lighting guide calls for details about light and shadow. If a linked image is the link’s only label, use alt text that explains where it goes.</p>
          <p>For charts, identify the kind of data and the main comparison readers need. Put verified values in the surrounding text or a table when readers need to consult them. This gives the photo or chart a short description and gives the data a place where readers can work with it.</p>
        </section>

        <section id="review">
          <h2>Check the draft against the picture.</h2>
          <p>Keep the source image open and check the main subject, count, colors and relative positions. Zoom in before quoting small text. Verify a name, date or figure against the image or accompanying notes. If a claim has no source, replace it with a detail the reader can see in the picture.</p>
          <p>Read the draft in the layout where it will appear. A caption can point out a detail when the surrounding copy sets the scene. Cut sentences that repeat the heading. If the final image is cropped, make sure the description still matches what the reader will see.</p>
          <p>Read the revised draft from start to finish. Introduce the main subject in the opening words, then give supporting details in an order a reader can follow. Keep the same name for an object throughout so the reader can tell when you refer to it again.</p>
        </section>

        <section id="upload-help">
          <h2>Bring your image.</h2>
          <p>Upload a JPEG, PNG, WebP or GIF up to 10 MB and 40 megapixels, or paste a public HTTPS image link. The tool describes the first frame of a GIF. Choose one of 11 output options: English, Spanish, French, German, Simplified Chinese, Traditional Chinese, Japanese, Korean, Russian, Portuguese or Italian. Generate once to get all four formats, then switch between Detailed, Caption, Alt text and Social.</p>
          <p>If an image link fails to load, the host may block access from your browser. Download the file and upload it from your device. If a photo has a tiny label that matters to the description, choose a crop where the label is legible and enough of the subject remains in view.</p>
          <p>Before generation, the service resizes the image and removes embedded metadata. Upload images you have permission to share and avoid sensitive personal information. <Link href="/privacy">Read about image privacy.</Link></p>
          <p>Try three images free without signing in. The sample photos let you compare all four formats without uploading a file or spending credits. Select a sample to see how the same image reads as a caption, alt text, a detailed description and a social post. When you have a draft for your own photo, copy the version that fits your page and revise it in your editor.</p>
        </section>
      </article>
    </div>

    <section id="try-image-describer" className="page-section" aria-labelledby="guide-action-title">
      <div className="page-section-heading">
        <h2 id="guide-action-title">Try the image describer</h2>
        <p>Upload a photo, load a public HTTPS image link or explore the river sample. Use this guide to check the result, then copy the format that fits your page and edit it in your own editor.</p>
      </div>
      <DescriberTool initialSampleId={example.id} />
    </section>
  </main>;
}

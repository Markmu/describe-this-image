import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DescriptionExample } from "@/components/DescriptionExample";
import { DescriberTool } from "@/components/DescriberTool";
import { PageIntro } from "@/components/PageIntro";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { SAMPLE_IMAGES } from "@/data/samples";
import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/ai-image-description");

const sample = SAMPLE_IMAGES.find(image => image.id === "product")!;

export default function AiImageDescriptionPage() {
  return (
    <main id="main-content" className="reading-page formats-page">
      <PublicBreadcrumbs trail={["/", "/how-to-use", "/ai-image-description"]} />
      <PageIntro title="AI image description formats" compact>
        <p>Compare alt text, captions, detailed descriptions and social copy from the same photo. Choose the format that serves the reader and edit the draft for where it will appear.</p>
        <a href="#try-image-describer" className="design-button">
          Try the image describer <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </PageIntro>

      <div className="description-content">
        <section aria-labelledby="format-example-title">
          <h2 id="format-example-title">One photo, four ways to describe it</h2>
          <p>The sample shows a front and a back view of two watches. Each description draws on that same evidence. The choice of format determines which details come forward and which ones can stay in the photo.</p>
          <DescriptionExample sample={sample} />
        </section>

        <section aria-labelledby="choose-format-title">
          <h2 id="choose-format-title">Choose a format by its purpose</h2>

          <div className="description-topic">
            <h3>Alt text for a web page</h3>
            <div>
              <p>Use alt text to carry the information the reader would miss if the image could not be seen. On a product page, a watch photo might show the front and back views. In an article about photo styling, the diagonal placement and pale background might matter more. The same picture can need different alt text on those pages.</p>
              <p>Put the subject and the relevant detail near the beginning. If the image is a link, describe its destination or action when that information is missing from the visible link text. When an image serves a decorative role and the surrounding text already carries its meaning, an empty alt attribute can be appropriate. Make that decision in the context of the published page.</p>
            </div>
          </div>

          <div className="description-topic">
            <h3>A caption for readers scanning a page</h3>
            <div>
              <p>A caption is visible text under or near an image. It can identify a view in a gallery, explain where an illustration fits in an article, or distinguish photos in a product comparison. Readers should be able to match the caption to the image without searching the surrounding copy for clues.</p>
              <p>The sample caption names the two watches and their arrangement. For a catalog with front, side and back images of the same item, rewrite each caption to name the view. If the article supplies a date, place or photographer credit, add the verified detail from that source where it helps the reader understand the photo.</p>
            </div>
          </div>

          <div className="description-topic">
            <h3>A detailed description for a closer reading</h3>
            <div>
              <p>Use this format when the relationship between details carries meaning. The watch example separates the dark face from the visible back and identifies how the straps lie on the surface. That detail helps a reader reconstruct the arrangement without needing the draft to guess the brand or construction.</p>
              <p>Start with the subject and setting. Move through the image in an order that makes sense, such as foreground to background or left to right. Group details about one object together. For charts or interfaces, describe the overall layout and add values from the source if readers need exact numbers. The <Link href="/describe-this-image-in-detail">describe this image in detail</Link> guide has a side-by-side example for a dashboard photo.</p>
            </div>
          </div>

          <div className="description-topic">
            <h3>Social copy for a post</h3>
            <div>
              <p>Social copy can add a point of view, a prompt or context from the campaign. In the sample, the wording draws attention to the two views and the soft gray background. A watch retailer could add a line about a confirmed collection name. A photographer could describe the setup if they know how the shot was made.</p>
              <p>Check the voice, claims and tags against your publishing guidelines. Use the platform’s image description field for the visual information a reader needs, even when the body of the post has a caption. That gives the caption room to carry the message of the post while the image description communicates the picture.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="edit-draft-title">
          <h2 id="edit-draft-title">Edit an AI image description for publication</h2>
          <ol className="list-decimal space-y-4 pl-6">
            <li><strong>Read it against the image.</strong> Open the original next to the draft. Compare the subject, count, colors and positions. Zoom in on labels and signs when the draft quotes text. Check names, dates and values against a source that supplies them.</li>
            <li><strong>Read it in place.</strong> Put the draft next to the headline, product name or body copy that readers will have. Trim information the adjacent text already supplies. Add a visible detail if removing it would make the image harder to understand.</li>
            <li><strong>Check one reader task.</strong> On a product page, make each image view distinct. In a guide, describe the feature the reader needs to find. In a gallery, distinguish two photos of the same subject with an observable difference.</li>
            <li><strong>Save the reviewed text in the right field.</strong> An <Link href="/alt-text-generator">alt text</Link> field, a <Link href="/image-caption-generator">gallery caption</Link> and a social post have different jobs. When you use a <Link href="/image-description-generator">batch AI image description generator</Link>, map the CSV columns to those fields and check the result on a sample page.</li>
          </ol>
          <p className="mt-5">Keep a consistent order across related images when it helps comparison. For a catalog, naming the product view before color or placement gives readers a stable pattern. For a mixed reference collection, let the subject and the intended use determine what information comes first.</p>
        </section>

        <section aria-labelledby="format-context-title">
          <h2 id="format-context-title">Adapt the same draft to three placements</h2>
          <p>On a product listing, suppose the heading supplies the brand and model. Use the alt text to identify the view that the image adds. “Front and back views of watches with pale straps” helps readers distinguish it from a close-up of the clasp. Keep verified material and size specifications in the listing’s product details.</p>
          <p>In a photo essay, a caption can guide the reader’s eye to a compositional choice. “One watch shows its face while the second shows its back” points to the pairing. Follow it with a note about the arrangement or lighting when that information contributes to the story. Credit the photographer using the credit supplied with the image.</p>
          <p>In a collection used for internal reference, a detailed description can capture features someone might search for, such as the pale straps, dark face and diagonal arrangement. Keep filenames and any internal tags in separate fields. Use the description to explain the relationship between the objects and the tags to group images with shared features.</p>
          <p>A chart needs a similar decision. If the article already includes the data and takeaway, a short description can name the chart and its role in the article. If readers need the numbers to use it, supply the figures from the underlying table alongside the visual description. Check the labels after any crop or resize, since text may be legible in the source and lost at the published size.</p>
          <p>Read the final draft with the surrounding content in view. A caption can explain the editorial point while the alt text describes the visible detail that supports it.</p>
        </section>
      </div>

      <section id="try-image-describer" className="page-section" aria-labelledby="compare-own-title">
        <div className="page-section-heading">
          <h2 id="compare-own-title">Compare formats on your own image</h2>
          <p>Upload a photo, paste a public HTTPS image link or explore the watch sample. Generate once to get all four formats. Switch between Detailed, Caption, Alt text and Social to compare them. Copy the draft that fits your page, then check it against the original and edit it before publishing.</p>
        </div>
        <DescriberTool initialSampleId={sample.id} />
      </section>
    </main>
  );
}

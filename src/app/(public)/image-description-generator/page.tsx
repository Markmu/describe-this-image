import Link from "next/link";
import { Download } from "lucide-react";
import { DescriptionExample } from "@/components/DescriptionExample";
import { JsonLd } from "@/components/JsonLd";
import { PageIntro } from "@/components/PageIntro";
import { AddToChromeButton } from "@/components/ChromeExtensionButton";
import { SAMPLE_IMAGES } from "@/data/samples";
import { descriptionCsv } from "@/lib/image-input";
import { CREDITS_PER_IMAGE, PRO_MONTH_PRICE_CENTS, PRO_YEAR_PRICE_CENTS, STARTER_PRICE_CENTS } from "@/lib/plans";
import { publicPageMetadata, publicPages, publicPageUrl } from "@/lib/public-pages";
import { BatchWorkspace } from "./BatchWorkspace";

const path = "/image-description-generator";
const sample = SAMPLE_IMAGES.find(image => image.id === "product")!;
const queue = [sample, SAMPLE_IMAGES.find(image => image.id === "landscape")!];
const sampleCsv = descriptionCsv(queue.map(image => ({
  fileName: image.id + ".jpg",
  language: "English",
  outputs: image.outputs,
})));

export const metadata = publicPageMetadata(path);

const questions = [
  ["How many images can I upload?", "You can queue up to 50 images. Each file can be up to 10 MB and 40 megapixels. The supported formats are JPG, PNG, WebP and GIF. The tool describes the first frame of a GIF."],
  ["Do I need a Pro plan?", `No. Batch generation and CSV export are available to every signed-in account with enough credits, including welcome and daily credits. Pro is a monthly credit allowance for regular image work. For one image without an account, use the homepage tool, which offers three guest descriptions.`],
  ["How are credits charged?", `Each image that completes uses ${CREDITS_PER_IMAGE} credits and returns four formats. Adding or removing a file in the queue uses zero credits. If the safety check blocks an image, it uses zero credits and the queue moves on.`],
  ["What goes into the CSV?", "The export contains one row for each completed image. Its columns are File name, Language, Alt text, Caption, Detailed description and Social caption. Pending, failed and blocked items are excluded."],
  ["Can a batch include multiple output languages?", "Choose one output language for the images you submit in a run. For a separate language version of the same files, start another run and save the exports under different names."],
];

export default function BatchGeneratorPage() {
  return (
    <main id="main-content" className="reading-page batch-page">
      <PageIntro title="Batch AI image description generator" compact>
        <p>Sign in with Google to describe up to 50 images per batch with any account. Choose a language and export all four formats to CSV. {CREDITS_PER_IMAGE} credits per completed image, paid from your credits.</p>
        <AddToChromeButton />
      </PageIntro>

      <BatchWorkspace />

      <div className="description-content">
        <section aria-labelledby="batch-example-title">
          <h2 id="batch-example-title">From the queue to a CSV</h2>
          <p>A queue with <code>product.jpg</code> and <code>landscape.jpg</code> uses {queue.length * CREDITS_PER_IMAGE} credits when both finish. Each row pairs one filename with its language and four descriptions. The preview shows the watch in the first row.</p>
          <p>Need one field for a single photo? Try the <Link href="/alt-text-generator">alt text generator</Link> or the <Link href="/image-caption-generator">caption generator</Link>.</p>
          <a
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(sampleCsv)}`}
            download="image-descriptions-sample.csv"
            className="design-text-link mt-5"
          >
            Download the sample CSV <Download size={18} aria-hidden="true" />
          </a>
          <DescriptionExample sample={sample} />
        </section>

        <section aria-labelledby="batch-workflow-title">
          <h2 id="batch-workflow-title">How to run a batch in the image description generator</h2>

          <div className="description-topic">
            <h3>Prepare the upload</h3>
            <div>
              <p>Give related files distinct names before adding them. A catalog might use the product ID followed by the view, such as <code>watch-042-front.jpg</code> and <code>watch-042-back.jpg</code>. Those names become the keys you can use to match each description to the correct image after export.</p>
              <p>Drop the files into the upload area or browse your device. Compare the queue with your source list and remove duplicates or photos you do not need. Crop the image to the area you want described if the source includes unrelated items. For a GIF, use a still image from the moment you want described when the opening frame does not show the relevant subject.</p>
            </div>
          </div>

          <div className="description-topic">
            <h3>Choose a language and check credits</h3>
            <div>
              <p>Select the language used on the destination page or in the catalog. Keep the original filenames stable if you are preparing versions for several markets. The Language column helps distinguish the exported descriptions when the two files have matching names.</p>
              <p>Multiply the number of images you plan to complete by {CREDITS_PER_IMAGE}. A run with 12 completed images uses {12 * CREDITS_PER_IMAGE} credits. A full run of 50 completed images uses {50 * CREDITS_PER_IMAGE}. That charge covers all four outputs for each image.</p>
              <p>Sign in and confirm that your credit balance covers the queue. No subscription is needed for a batch. If a request fails and processing stops, review the message and the statuses of the remaining images before resuming. Completed images stay in the queue for export.</p>
              <p>If a status reads <strong>blocked</strong>, remove the image or leave it out of the batch. If a status reads <strong>error</strong>, read the message and address the cause before selecting <strong>Generate descriptions</strong> again. The tool retries errored images and processes pending ones. Keep the remaining credit balance in mind when you add replacement images or start the next set.</p>
            </div>
          </div>

          <div className="description-topic">
            <h3>Match each output to its destination</h3>
            <div>
              <p>Use the alt text column for the image field in a content management system and the caption column for visible text under the photo. A product page can give the photo a short alt description and use the longer output as a draft for its media notes. A gallery can use a caption that tells visitors what the image shows at a glance.</p>
              <p>The detailed description records visible details such as the arrangement, lighting and colors. Compare it with the file and use your product records for facts such as dimensions or materials. The social caption gives you a draft for a post. Add the context of your campaign and check names, claims and tags against your publishing guidelines.</p>
              <p>Review the <Link href="/ai-image-description">AI image description formats</Link> to decide which column suits each destination. Follow the <Link href="/blog/batch-image-descriptions-csv">CSV review guide</Link> to match rows to files. For product galleries, compare the drafts with these <Link href="/blog/shopify-product-image-alt-text">Shopify alt text examples</Link>.</p>
            </div>
          </div>

          <div className="description-topic">
            <h3>Export and review the CSV</h3>
            <div>
              <p>When the queue has finished, select <strong>Export CSV</strong>. The number on the button reflects the images with results. Open the file with a spreadsheet or CSV importer and match entries using the File name column. Keep the file encoding set to UTF-8 so words in the chosen language display as written.</p>
              <p>When importing into a content management system, map the columns to the fields it expects. Test the mapping with a few rows and open the resulting pages. Check that the right caption appears under each image and that alt text has landed in the accessibility field. Keep the original export as a reference while refining the working copy.</p>
              <p>Compare the CSV row count with the completed count in the interface. If an image is missing from the export, check its status in the queue. Download the results you intend to keep before clearing the queue or leaving the page.</p>
            </div>
          </div>
          <div className="description-topic">
            <h3>Apply the export to a catalog</h3>
            <div>
              <p>Suppose your catalog has 24 products with a front photo and a back photo for each one. The 48 files fit into one batch and would use {48 * CREDITS_PER_IMAGE} credits if every image completes. Include the view in each filename so the two records for a product can be matched in a spreadsheet by product ID and view.</p>
              <p>Review the pairs before importing. Look for repeated drafts that describe the watch face in both views, or assign the same color to the face and the strap. Correct the wording from the matching photo and use the catalog’s product attributes when the description needs a specific color name.</p>
              <p>Import a test pair with the alt text and caption mapped to separate fields. Check both views of the product in the gallery. Keep the detailed and social columns in the spreadsheet when your storefront has no corresponding fields, so the drafts remain available for editorial and campaign use.</p>
            </div>
          </div>
        </section>

        <section className="description-faq" aria-labelledby="batch-faq-title">
          <h2 id="batch-faq-title">Batch generator FAQ</h2>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </div>

      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: publicPages[path].title,
        url: publicPageUrl(path),
        description: publicPages[path].description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires a browser with JavaScript enabled",
        // Batches are paid from credits, so the tool is free to start with a signed-in account.
        isAccessibleForFree: true,
        offers: [
          { "@type": "Offer", name: "Free account", price: "0", priceCurrency: "USD", url: publicPageUrl("/pricing") },
          { "@type": "Offer", name: "Starter Pack", price: STARTER_PRICE_CENTS / 100, priceCurrency: "USD", url: publicPageUrl("/pricing") },
          { "@type": "Offer", name: "Pro Monthly", price: PRO_MONTH_PRICE_CENTS / 100, priceCurrency: "USD", url: publicPageUrl("/pricing") },
          { "@type": "Offer", name: "Pro Annual", price: PRO_YEAR_PRICE_CENTS / 100, priceCurrency: "USD", url: publicPageUrl("/pricing") },
        ],
      }} />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: questions.map(([name, text]) => ({
          "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text },
        })),
      }} />
    </main>
  );
}

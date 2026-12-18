import { locales, localizedPath, translations } from "@/lib/i18n/routes";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HomeReadingWorkspace } from "@/components/HomeReadingWorkspace";
import { ReadingMotion } from "@/components/ReadingMotion";
import { DescriptionExample } from "@/components/DescriptionExample";
import { SAMPLE_IMAGES } from "@/data/samples";
import { JsonLd } from "@/components/JsonLd";
import { ACCOUNT_WELCOME_CREDITS, STARTER_PRICE, STARTER_CREDITS, STARTER_IMAGES, PRO_YEAR_PRICE, PRO_YEAR_MONTHLY_CREDITS, PRO_YEAR_MONTHLY_IMAGES, PRO_MONTH_PRICE, PRO_MONTH_CREDITS, PRO_MONTH_IMAGES, CREDITS_PER_IMAGE } from "@/lib/plans";
import { publicPageMetadata, publicPageUrl, SITE_NAME } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/");
const example = SAMPLE_IMAGES.find(image => image.id === "landscape")!;

const questions=[
  ["What can I upload?","JPEG, PNG, WebP or GIF images up to 10 MB and 40 megapixels. GIF descriptions use the first frame. You can also load a public HTTPS image link when its host allows browser access."],
  ["Can I try it for free?",`Yes. Describe three images without an account. Sign in with Google for ${ACCOUNT_WELCOME_CREDITS} welcome credits per account, enough for five images. Each image description uses ${CREDITS_PER_IMAGE} credits and returns four formats. Welcome credits never expire. Signed-in users get one free image per day, subject to capacity. Daily credits reset at 00:00 UTC and are used first. Sample previews do not use credits.`],
  ["Where are the examples?","The sample photos in the tool have four prepared outputs. Select a sample and switch between Detailed, Caption, Alt text and Social to compare the writing. The landscape example on this page puts all four side by side."],
  ["What happens to my image?","Previews stay in your browser until you generate. Generation uploads the image to temporary private storage. SeeAPI checks it for content safety, and Google Gemini describes images that pass the check. The service saves generated text as description history. See the privacy notice for retention periods."],
  ["Which languages?","English, Spanish, French, German, Simplified Chinese, Traditional Chinese, Japanese, Korean, Russian, Portuguese and Italian. Choose the language before generating. Sample text is in English."],
  ["Can I describe a batch?",`Yes. Sign in with Google and open the batch AI image description generator: any signed-in account can queue up to 50 images and export CSV, as long as its credits cover the run. Each completed generation uses ${CREDITS_PER_IMAGE} credits. Review the generated descriptions before importing them into your website.`],
];
export default function HomePage(){
return <main id="main-content" className="editorial-home">
  <ReadingMotion/>
  <JsonLd data={{"@context":"https://schema.org","@type":"WebSite",name:SITE_NAME,url:publicPageUrl("/")}}/>
  <HomeReadingWorkspace>
    <div className="editorial-heading"><h2 id="workspace-title" data-enter>Your image.<br/>Your words.</h2><p data-enter data-delay="90">A longer description. A line of alt text. A caption that fits.<br/>{" "}Upload an image and choose what you need.</p></div>
  </HomeReadingWorkspace>
  <section className="reading-method" aria-labelledby="method-title">
    <div className="method-side" data-enter><h2 id="method-title">Give the image<br/>a little context.</h2><Link href="/how-to-use">A guide to better descriptions <ArrowUpRight size={20}/></Link></div>
    <div className="method-copy">
      <p className="reading-statement" data-enter>Good words start with a closer look.</p>
      <div data-enter><h3>Choose your image</h3><p>A landscape, a product, a portrait. Start with a clear image and let the visible details lead.</p></div>
      <div data-enter><h3>Find the right format</h3><p>Use detailed mode for a scene, a <Link href="/image-caption-generator" className="underline underline-offset-4">caption for a gallery</Link>, or <Link href="/alt-text-generator" className="underline underline-offset-4">alt text</Link> that makes sense on your page. Choose from 11 language options. For a visual reference, use <Link href="/image-to-prompt" className="underline underline-offset-4">Image to Prompt</Link> to capture the framing and light. <Link href="/describe-this-image-in-detail#detailed-example" className="underline underline-offset-4">See how to describe this image in detail.</Link></p></div>
      <div data-enter><h3>Make it yours</h3><p>Read the draft alongside your image. Check names, small text and inferred details. Copy the result and shape it for your audience.</p></div>
    </div>
  </section>
  <div className="description-content home-description-content">
    <section id="image-description-examples" aria-labelledby="home-examples-title">
      <h2 id="home-examples-title">AI image description examples</h2>
      <p>The landscape below gives each output the same subject. Compare what the short caption keeps, what the detailed description adds, and how the alt text and social caption serve different readers.</p>
      <DescriptionExample sample={example} />
      <div className="description-topic">
        <h3>Choose the version you need</h3>
        <div>
          <p>For a travel article, a caption can identify the river and cliffs while the surrounding copy explains the location. For a web page about framing a landscape, alt text can point out the trees and cliffs that frame the river. Add a place name when you have confirmation from the photographer or the article. Compare <Link href="/blog/alt-text-vs-caption">alt text vs. caption</Link> to decide which details belong under the photo.</p>
          <p>A detailed description helps a reader picture the scene without opening a larger version. For speaking practice, try the <Link href="/blog/pte-describe-image-practice">PTE Describe Image exercises</Link> with a timer. For a social post, use the photo as a starting point and add the context readers need to understand why you shared it. See the <Link href="/ai-image-description">AI image description formats</Link> guide for a comparison with a product photo.</p>
        </div>
      </div>
      <div className="description-topic">
        <h3>Try one of your own photos</h3>
        <div>
          <p>Choose a picture you know well, such as a product you sell or a scene you photographed. Upload the file in the <Link href="/#describer">AI image describer</Link>, then select the output language. For an image hosted online, use its direct public HTTPS address when the host permits the browser to load it.</p>
          <p>For a photo of a shop sign, use <Link href="/extract-text-from-image">Extract Text from Image</Link> to copy the opening hours. To check a detail such as which entrance has a ramp, use <Link href="/chat-with-image">Chat with Image</Link> and compare the answer with the photo. See <Link href="/blog/questions-to-ask-about-an-image">questions to ask about an image</Link> for ways to narrow the search.</p>
          <p>After generation, switch formats to compare the drafts for the same picture. Copy the version that fits the page you are writing and compare it with the photo. Check numbers, proper names, and small text at full size. The <Link href="/blog/extract-text-from-receipts">receipt transcription guide</Link> shows how to check line items against the total. Use the words a reader needs to understand the image in that setting.</p>
        </div>
      </div>
      <div className="description-topic">
        <h3>Write for the page around the image</h3>
        <div>
          <p>Imagine the river photo opening a story about evening light. The pink sky and darker foreground may be the details your reader needs. If the same photo accompanies a guide to valley landforms, the river’s position between the cliffs matters more. Keep a draft specific to the page where you will use it.</p>
          <p>Try reading the caption after the paragraph that introduces the image. If the paragraph already identifies the setting, use the caption to draw attention to a feature readers can look for. If an image communicates a step in a guide, name the visible feature that helps readers complete that step. The <Link href="/how-to-use">picture description guide</Link> walks through subject, setting, lighting and detail with the landscape and other examples.</p>
          <p>For a portfolio or collection, use a consistent description pattern across the images but include a detail that distinguishes each one. For two portraits from the same session, the turn of the subject’s head or a change in lighting may help readers tell them apart. For a creative brief, see how these details translate into <Link href="/blog/image-to-prompt-examples">image prompts</Link>.</p>
          <p>In a product gallery, each view can answer a different question. The <Link href="/blog/shopify-product-image-alt-text">Shopify alt text guide</Link> shows how to describe a watch from several angles. The <Link href="/blog/etsy-listing-photo-descriptions">Etsy listing photo guide</Link> covers details a shopper might look for before buying.</p>
        </div>
      </div>
      <div className="description-topic">
        <h3>What the free trial includes</h3>
        <div>
          <p>The guest allowance covers three images. Each description includes alt text, a short caption, a detailed description, and social copy. You can switch among those outputs without submitting the image again. The built-in examples are available for comparison without using your image allowance.</p>
          <p>A Google account sign-in includes {ACCOUNT_WELCOME_CREDITS} welcome credits per account and one free image per day. Each completed image description uses {CREDITS_PER_IMAGE} credits. When you need to prepare a set of images, the <Link href="/image-description-generator">batch AI image description generator</Link> offers a queue and CSV export for every signed-in account, paid from the same credits. See <Link href="/blog/batch-image-descriptions-csv">how to review the exported CSV</Link> before importing it into your catalog.</p>
        </div>
      </div>
    </section>
  </div>
  <section className="reading-plans" aria-labelledby="plans-title">
    <div className="plan-paper"><h2 id="plans-title" data-enter>A little.<br/>Or a lot.</h2><p data-enter>Start with three free images.<br/>Make room for the next thousand.</p><Link href="/pricing" data-enter className="design-text-link">Compare every plan <ArrowUpRight size={22}/></Link></div>
    <div className="plan-ink" data-enter>
      <div className="plan-annual"><p className="plan-price" data-enter>{PRO_YEAR_PRICE}<span>/ year</span></p><p>Pro Annual · {PRO_YEAR_MONTHLY_IMAGES} image descriptions each month.<br/>{PRO_YEAR_MONTHLY_CREDITS.toLocaleString("en-US")} credits/month for images and batches alike.</p><Link href="/pricing" className="design-button">Explore Pro <ArrowUpRight size={20}/></Link></div>
      <div className="plan-alternatives" data-enter><p><strong>Just getting started?</strong><br/>{STARTER_IMAGES} image descriptions · {STARTER_CREDITS.toLocaleString("en-US")} credits. {STARTER_PRICE} once. No expiry.</p><p><strong>Prefer monthly?</strong><br/>Pro at {PRO_MONTH_PRICE} per month.<br/>{PRO_MONTH_IMAGES} image descriptions · {PRO_MONTH_CREDITS.toLocaleString("en-US")} credits.</p></div>
    </div>
  </section>
  <section className="reading-faq" aria-labelledby="faq-title"><h2 id="faq-title" data-enter>A few things<br/>to know.</h2><div>{questions.map(([question,answer])=><details key={question} data-enter><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}<Link href="/privacy" className="design-text-link">Image handling & privacy <ArrowUpRight size={20}/></Link></div></section>
  <nav aria-label="Languages" className="flex flex-wrap justify-center gap-x-6 gap-y-3 px-5 py-8 text-sm underline underline-offset-4">
    {translations.map(lang => <a key={lang} lang={locales[lang].tag} hrefLang={locales[lang].tag} href={localizedPath(lang, "/")}>{locales[lang].name}</a>)}
  </nav>
</main>;
}

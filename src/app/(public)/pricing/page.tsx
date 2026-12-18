import Image from "next/image";
import Link from "next/link";
import { SupportEmail } from "@/components/SupportEmail";
import { ArrowUpRight } from "lucide-react";
import { PageIntro } from "@/components/PageIntro";
import { SAMPLE_IMAGES } from "@/data/samples";
import {
  ACCOUNT_WELCOME_CREDITS, CREDITS_PER_IMAGE, GUEST_FREE_CREDITS,
  STARTER_PRICE, STARTER_CREDITS, STARTER_IMAGES,
  PRO_MONTH_PRICE, PRO_MONTH_CREDITS, PRO_MONTH_IMAGES,
  PRO_YEAR_PRICE, PRO_YEAR_MONTHLY_CREDITS, PRO_YEAR_MONTHLY_IMAGES,
} from "@/lib/plans";
import { PricingCheckoutButton } from "@/components/PricingCheckoutButton";
import { billingEnabled } from "@/lib/billing/configuration";

import { publicPageMetadata } from "@/lib/public-pages";

export const metadata = publicPageMetadata("/pricing");

const plans = [
  {
    id: "free", name: "Free", price: "$0", period: "to try",
    description: "A first look at what your image can say.",
    allowance: GUEST_FREE_CREDITS / CREDITS_PER_IMAGE + " images", allowancePeriod: "without an account",
    credits: GUEST_FREE_CREDITS + " guest credits",
    features: [
      ACCOUNT_WELCOME_CREDITS + " welcome credits for 5 more image descriptions with Google",
      "1 free image per day with Google · resets at 00:00 UTC",
      "Batch descriptions and CSV export with any signed-in account",
      "Guest trial subject to shared-network limits",
      "Single-image upload and image links",
    ],
    label: "Describe an image",
  },
  {
    id: "starter", name: "Starter Pack", price: STARTER_PRICE, period: "one-time payment",
    description: "For images that come along now and then.",
    allowance: STARTER_IMAGES + " images", allowancePeriod: "to describe when you need",
    credits: STARTER_CREDITS.toLocaleString("en-US") + " credits · no expiry",
    features: [
      "No subscription or recurring charge",
      "Batch descriptions, alt text and CSV export with your credits",
      "Use your credits at your own pace",
    ],
    label: "Buy Starter Pack",
  },
  {
    id: "pro-month", name: "Pro Monthly", price: PRO_MONTH_PRICE, period: "billed monthly",
    description: "For a month of image descriptions.",
    allowance: PRO_MONTH_IMAGES + " images", allowancePeriod: "to describe each month",
    credits: PRO_MONTH_CREDITS.toLocaleString("en-US") + " credits / month",
    features: [
      `${PRO_MONTH_IMAGES} image descriptions every month`,
      "Batch descriptions and CSV export, the same as every account",
      "Credits expire at the next monthly window",
    ],
    label: "Get Pro Monthly",
  },
  {
    id: "pro-year", name: "Pro Annual", price: PRO_YEAR_PRICE, period: "billed yearly",
    description: "For image work throughout the year.",
    allowance: PRO_YEAR_MONTHLY_IMAGES + " images", allowancePeriod: "to describe each month",
    credits: PRO_YEAR_MONTHLY_CREDITS.toLocaleString("en-US") + " credits / month",
    features: [
      `${PRO_YEAR_MONTHLY_IMAGES - PRO_MONTH_IMAGES} more images per month than Pro Monthly`,
      "12 monthly credit windows; no rollover",
    ],
    label: "Get Pro Annual",
  },
] as const;

export default function PricingPage() {
  const canPurchase = billingEnabled();
  return <main id="main-content" className="reading-page pricing-page">
    <PageIntro title="Image description pricing">
      <p>Image descriptions, alt text and captions. Choose a one-time pack or make room for image work every month.</p>
    </PageIntro>

    <section className="pricing-plans" aria-label="Image description plans">
      {!canPurchase && <p className="page-notice">Paid plans are coming soon. Start with the Free plan.</p>}
      <div className="plan-options">
        {plans.map(plan => <article className="plan-option" data-featured={plan.id === "pro-year"} key={plan.id} aria-labelledby={"plan-" + plan.id}>
          <h2 id={"plan-" + plan.id}>{plan.name}</h2>
          <p className="plan-description">{plan.description}</p>
          <div className="plan-payment"><p className="plan-card-price">{plan.price}</p><p className="plan-period">{plan.period}</p></div>
          <div className="plan-allowance"><p><strong>{plan.allowance}</strong><span>{plan.allowancePeriod}</span></p><p className="plan-credits">{plan.credits}</p></div>
          {(plan.id === "free" || canPurchase) && <div className="plan-card-action">{plan.id === "free"
            ? <Link className="quiet-button" href="/#describer">{plan.label}</Link>
            : <PricingCheckoutButton offerId={plan.id} label={plan.label} featured={plan.id === "pro-year"} />}</div>}
          <ul className="plan-features">{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
        </article>)}
      </div>
      <p className="pricing-terms">All prices in USD. One image description uses {CREDITS_PER_IMAGE} credits and includes all four text formats. An image prompt, text extraction or answer costs {CREDITS_PER_IMAGE} credits per request and returns one result. Sample previews use no credits.</p>
      <p className="pricing-terms">
        Before checkout, review the <Link className="underline" href="/terms">Terms of Service</Link> and{" "}
        <Link className="underline" href="/refund-policy">Refund Policy</Link>.
      </p>
    </section>

    <section className="page-section plan-image-examples" aria-labelledby="reading-examples-title">
      <div><h2 id="reading-examples-title">One image.<br />Four readings.</h2><p>Portraits, places, products and charts. Every plan includes detailed image descriptions, short captions, alt text and social copy in 11 languages.</p><Link href="/#describer" className="design-text-link">Explore the sample readings<ArrowUpRight size={17} aria-hidden="true" /></Link></div>
      <div className="plan-image-strip">{SAMPLE_IMAGES.map(image => <figure key={image.id}>
        <Image src={image.fullUrl} alt={image.outputs.alt}
          width={image.width} height={image.height}
          sizes="(max-width: 760px) calc(50vw - 26px), (max-width: 1920px) 18vw, 345px" />
      </figure>)}</div>
    </section>

    <section className="page-section pricing-billing" aria-labelledby="billing-title">
      <div className="page-section-heading"><h2 id="billing-title">A few details.<br />Before you choose.</h2><p>Credits give you room to describe your images. Choose your pace, with billing and credit windows explained below.</p></div>
      <div className="billing-notes">
        <div><h3>Payments and subscriptions.</h3><p>Payments are handled by Creem. Starter is a one-time purchase. Pro Monthly is billed {PRO_MONTH_PRICE} each month; Pro Annual is billed {PRO_YEAR_PRICE} each year. Manage your subscription through your account. For billing questions, email <SupportEmail />.</p></div>
        <div><h3>Your monthly allowance.</h3><p>Pro Annual includes {PRO_YEAR_MONTHLY_IMAGES} image descriptions each month for 12 months. Subscription credits expire at the next monthly window. Starter credits have no expiry. <Link href="/blog/batch-image-descriptions-csv">Batch descriptions and CSV export</Link> are available to every signed-in account and use the same credits.</p></div>
        <div><h3>Your first descriptions.</h3><p>Describe three images without an account. Sign in with Google for {ACCOUNT_WELCOME_CREDITS} welcome credits, enough to describe five more images. Welcome credits never expire. Your daily free image is used first and resets at 00:00 UTC. Unused daily credits expire. Daily availability is subject to site capacity.</p></div>
        <div><h3>Your images and words.</h3><p>Image descriptions require an available image service. Review every draft before publishing. See <Link href="/blog/alt-text-vs-caption">when to use alt text or a caption</Link>. <Link href="/privacy">Read how images are handled.</Link></p></div>
      </div>
    </section>
  </main>;
}

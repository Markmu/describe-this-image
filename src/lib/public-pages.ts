import { languageUrls } from "./i18n/routes";
import type { Metadata } from "next";
import { PRO_MONTH_PRICE, PRO_YEAR_PRICE, STARTER_PRICE } from "@/lib/plans";

export const SITE_NAME = "Describe This Image";
export const SITE_ORIGIN = "https://describethisimage.com";

// Update lastModified when a page's content, links, or structured data changes.
export const publicPages = {
  "/": {
    title: "Free AI Image Describer",
    description: "Generate detailed descriptions, captions, alt text and social copy in 11 languages with our AI image describer. Try three images free without an account.",
    llmsSummary: "Upload a picture or load a public image URL to generate four formats, with a three-image trial without an account.",
    lastModified: "2026-12-16",
  },
  "/image-description-generator": {
    title: "Batch AI Image Description Generator",
    description: "Use the AI image description generator to describe up to 50 images per batch with any signed-in account. Export alt text, captions, detailed descriptions and social copy to CSV.",
    llmsSummary: "Sign in to describe up to 50 images per batch and export all four formats to CSV, paid from your credits.",
    lastModified: "2026-12-16",
  },
  "/describe-this-image-in-detail": {
    title: "Describe an Image in Detail",
    description: "Describe an image in detail with an AI tool. Compare a short caption with a longer example and learn how to verify details against the original.",
    llmsSummary: "Generate a detailed description, compare it with a short caption, and learn to check claims against the source image.",
    lastModified: "2026-12-12",
  },
  "/ai-image-description": {
    title: "AI Image Description Formats and Uses",
    description: "Compare four AI image description formats and see when to use alt text, detailed descriptions and captions for websites, product listings and social media.",
    llmsSummary: "Compare detailed descriptions, captions, alt text, and social copy using the examples or your own image.",
    lastModified: "2026-12-12",
  },
  "/how-to-use": {
    title: "How to Describe a Picture",
    description: "Learn how to describe a picture, from its subject and setting to light and detail. Use examples to choose a format and write alt text for the page.",
    llmsSummary: "Follow examples to describe a picture's subject, setting, and light, then try the steps with the image tool on the page.",
    lastModified: "2026-12-12",
  },
  "/alt-text-generator": {
    title: "Alt Text Generator",
    description: "Write alt text for a product, portrait or landscape. Upload a photo, compare examples and adapt the result to the page where it appears.",
    llmsSummary: "Write alt text for a product, portrait or landscape.",
    lastModified: "2026-12-12",
  },
  "/image-caption-generator": {
    title: "Image Caption Generator",
    description: "Use the image caption generator to write a short caption for a gallery, news story or product listing. Compare examples and copy your draft.",
    llmsSummary: "Turn a photo into a short caption for a gallery, article or product listing.",
    lastModified: "2026-12-12",
  },
  "/image-to-prompt": {
    title: "Image to Prompt",
    description: "Turn a reference image into a reusable AI art prompt with the subject, composition, lighting, colors and visual style of the original.",
    llmsSummary: "Turn a reference image into a reusable AI art prompt with the subject, composition, lighting, colors and visual style of the original.",
    lastModified: "2026-12-12",
  },
  "/extract-text-from-image": {
    title: "Extract Text from Image",
    description: "Copy printed text from a screenshot, receipt or photo with OCR. Check names, numbers and line breaks against the original image.",
    llmsSummary: "Copy printed text from a screenshot, receipt or photo with OCR.",
    lastModified: "2026-12-12",
  },
  "/chat-with-image": {
    title: "Chat with Image",
    description: "Use Chat with Image to identify objects, compare chart labels and spot details in photos or screenshots. Ask a question and check the answer against your image.",
    llmsSummary: "Upload a picture and ask a question about a detail, object or label.",
    lastModified: "2026-12-13",
  },
  "/blog": {
    title: "Image Description Blog",
    description: "Explore image description guides for Shopify and Etsy, compare alt text with captions, and practice describing charts with worked examples.",
    llmsSummary: "Explore practical guides to writing product alt text, describing pictures for PTE practice and turning reference images into prompts.",
    lastModified: "2026-12-13",
  },
  "/terms": {
    title: "Terms of Service",
    description: "Read the terms for using Describe This Image, including account access, image uploads, AI outputs, credits and subscriptions.",
    llmsSummary: "Read the terms for using Describe This Image, including account access, image uploads, AI outputs, credits and subscriptions..",
    lastModified: "2026-12-12",
  },
  "/refund-policy": {
    title: "Refund Policy",
    description: "Learn how to request a refund for a Describe This Image purchase, what information to provide and how to cancel a subscription.",
    llmsSummary: "Learn how to request a refund for a Describe This Image purchase, what information to provide and how to cancel a subscription..",
    lastModified: "2026-12-12",
  },
  "/pricing": {
    title: "Image Description Pricing and Plans",
    description: `Compare image description plans and credits. Try three images for free, buy a ${STARTER_PRICE} Starter Pack, or choose Pro at ${PRO_MONTH_PRICE} monthly or ${PRO_YEAR_PRICE} yearly.`,
    llmsSummary: "Compare the free trial, Starter Pack, and Pro subscriptions to see their prices, credit allowances, and features.",
    lastModified: "2026-12-12",
  },
  "/privacy": {
    title: "Privacy and Image Handling",
    description:
      "Learn how Describe This Image processes uploads, stores generated descriptions, and handles account data, cookies, analytics and payments, and how the Chrome extension handles images, sign-in and settings.",
    llmsSummary:
      "Read how the service processes uploads, retains generated descriptions, and handles account data, cookies, analytics, and payments, including the Chrome extension.",
    lastModified: "2026-12-16",
  },
};

const shareImage = {
  url: new URL("/images/editorial/describe-this-image-og.jpg", SITE_ORIGIN).href,
  width: 1200,
  height: 630,
  alt: "Describe This Image with a photograph of a river winding through a forested valley",
};

export function publicPageUrl(path: string): string {
  return path === "/" ? SITE_ORIGIN : new URL(path, SITE_ORIGIN).href;
}

export function publicPageMetadata(path: keyof typeof publicPages): Metadata {
  return pageMetadata(path, publicPages[path], path, "en_US");
}

// DevPages confirms ownership from the home page head, so every language's home page carries this tag.
const homePageVerification: Metadata = {
  verification: { other: { "devpages-verification": "9781357f07b596bfad01ba8f584f6c0a" } },
};

export function pageMetadata(path: string, { title, description }: { title: string; description: string }, base: string, locale: string): Metadata {
  const pageTitle = `${title} | ${SITE_NAME}`;
  const url = publicPageUrl(path);

  return {
    ...(base === "/" ? homePageVerification : {}),
    title: { absolute: pageTitle },
    description,
    alternates: { canonical: url, languages: languageUrls(base, SITE_ORIGIN) },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale,
      title: pageTitle,
      description,
      url,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: [{ url: shareImage.url, alt: shareImage.alt }],
    },
  };
}

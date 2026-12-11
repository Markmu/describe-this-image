import type { Metadata } from "next";
import { PRO_MONTH_PRICE, PRO_YEAR_PRICE, STARTER_PRICE } from "@/lib/plans";

export const SITE_NAME = "Describe This Image";
export const SITE_ORIGIN = "https://describethisimage.com";

// Update lastModified when a page's content, links, or structured data changes.
export const publicPages = {
  "/": {
    title: "Free AI Image Describer",
    description: "Generate detailed descriptions, captions, alt text and social copy in eight languages with our AI image describer. Try one image free without an account.",
    llmsSummary: "Upload a picture or load a public image URL to generate four formats, with one free image trial without an account.",
    lastModified: "2026-12-11",
  },
  "/image-description-generator": {
    title: "Batch AI Image Description Generator",
    description: "Use the AI image description generator to describe up to 50 images per batch with Pro. Export alt text, captions, detailed descriptions and social copy to CSV.",
    llmsSummary: "Use Pro to describe up to 50 images per batch and export all four formats to CSV.",
    lastModified: "2026-12-11",
  },
  "/describe-this-image-in-detail": {
    title: "Describe an Image in Detail",
    description: "Describe an image in detail with an AI tool. Compare a short caption with a longer example and learn how to verify details against the original.",
    llmsSummary: "Generate a detailed description, compare it with a short caption, and learn to check claims against the source image.",
    lastModified: "2026-12-11",
  },
  "/ai-image-description": {
    title: "AI Image Description Formats and Uses",
    description: "Compare four AI image description formats and see when to use alt text, detailed descriptions and captions for websites, product listings and social media.",
    llmsSummary: "Compare detailed descriptions, captions, alt text, and social copy using the examples or your own image.",
    lastModified: "2026-12-11",
  },
  "/how-to-use": {
    title: "How to Describe a Picture",
    description: "Learn how to describe a picture, from its subject and setting to light and detail. Use examples to choose a format and write alt text for the page.",
    llmsSummary: "Follow examples to describe a picture's subject, setting, and light, then try the steps with the image tool on the page.",
    lastModified: "2026-12-11",
  },
  "/pricing": {
    title: "Image Description Pricing and Plans",
    description: `Compare image description plans and credits. Try one image for free, buy a ${STARTER_PRICE} Starter Pack, or choose Pro at ${PRO_MONTH_PRICE} monthly or ${PRO_YEAR_PRICE} yearly.`,
    llmsSummary: "Compare the free trial, Starter Pack, and Pro subscriptions to see their prices, credit allowances, and features.",
    lastModified: "2026-12-03",
  },
  "/privacy": {
    title: "Privacy and Image Handling",
    description: "Learn how Describe This Image processes uploads, stores generated descriptions, and handles account data, cookies, analytics and payments.",
    llmsSummary: "Read how the service processes uploads, retains generated descriptions, and handles account data, cookies, analytics, and payments.",
    lastModified: "2026-11-29",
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
  const { title, description } = publicPages[path];
  const pageTitle = `${title} | ${SITE_NAME}`;
  const url = publicPageUrl(path);

  return {
    title: { absolute: pageTitle },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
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

import type { Metadata } from "next";
import { PRO_MONTH_PRICE, PRO_YEAR_PRICE, STARTER_PRICE } from "@/lib/plans";

export const SITE_NAME = "Describe This Image";
export const SITE_ORIGIN = "https://describethisimage.com";

// Update lastModified when a page's content, links, or structured data changes.
export const publicPages = {
  "/": {
    title: "Free AI Image Describer",
    description: "Turn images into detailed descriptions, captions, alt text and social copy in eight languages. Try one image without an account.",
    lastModified: "2026-11-29",
  },
  "/image-description-generator": {
    title: "Batch Image Description Generator",
    description: "Describe up to 50 images per batch with Pro. Generate detailed descriptions, captions, alt text and social copy, then export the completed results to CSV.",
    lastModified: "2026-11-28",
  },
  "/describe-this-image-in-detail": {
    title: "Detailed AI Image Description Tool",
    description: "See a short caption and detailed description of the same image. Learn how to verify visual details and draft a description of your own image.",
    lastModified: "2026-11-29",
  },
  "/ai-image-description": {
    title: "AI Image Description Formats and Uses",
    description: "Compare four AI image description formats and see when to use alt text, detailed descriptions and captions for websites, product listings and social media.",
    lastModified: "2026-11-29",
  },
  "/how-to-use": {
    title: "How to Describe a Picture",
    description: "Learn how to describe a picture, from its subject and setting to light and detail. Use examples to choose a format and write alt text for the page.",
    lastModified: "2026-11-29",
  },
  "/pricing": {
    title: "Image Description Pricing and Plans",
    description: `Compare image description plans and credits. Try one image for free, buy a ${STARTER_PRICE} Starter Pack, or choose Pro at ${PRO_MONTH_PRICE} monthly or ${PRO_YEAR_PRICE} yearly.`,
    lastModified: "2026-11-28",
  },
  "/privacy": {
    title: "Privacy and Image Handling",
    description: "Learn how Describe This Image processes uploads, stores generated descriptions, and handles account data, cookies, analytics and payments.",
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

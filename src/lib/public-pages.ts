import type { Metadata } from "next";
import { PRO_MONTH_PRICE, PRO_YEAR_PRICE, STARTER_PRICE } from "@/lib/plans";

export const SITE_NAME = "Describe This Image";
export const SITE_ORIGIN = "https://describethisimage.com";

export const publicPages = {
  "/": {
    title: "Free AI Image Describer",
    description: "Turn images into detailed descriptions, captions, alt text and social copy in eight languages. Try one image without an account.",
  },
  "/image-description-generator": {
    title: "Batch Image Description Generator",
    description: "Describe up to 50 images per batch with Pro. Generate detailed descriptions, captions, alt text and social copy, then export the completed results to CSV.",
  },
  "/describe-this-image-in-detail": {
    title: "Detailed AI Image Description Tool",
    description: "Draft detailed descriptions of scenes, artwork and portraits. Describe subjects, settings, colors and lighting, and review the draft against your image.",
  },
  "/ai-image-description": {
    title: "AI Image Description Formats and Uses",
    description: "Compare four AI image description formats and see when to use alt text, detailed descriptions and captions for websites, product listings and social media.",
  },
  "/how-to-use": {
    title: "How to Describe a Picture",
    description: "Learn how to describe a picture, from its subject and setting to light and detail. Use examples to choose a format and write alt text for the page.",
  },
  "/pricing": {
    title: "Image Description Pricing and Plans",
    description: `Compare image description plans and credits. Try one image for free, buy a ${STARTER_PRICE} Starter Pack, or choose Pro at ${PRO_MONTH_PRICE} monthly or ${PRO_YEAR_PRICE} yearly.`,
  },
  "/privacy": {
    title: "Privacy and Image Handling",
    description: "Learn how Describe This Image processes uploads, stores generated descriptions, and handles account data, cookies, analytics and payments.",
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

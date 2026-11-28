import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/public-pages";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/api/",
    },
    sitemap: new URL("/sitemap.xml", SITE_ORIGIN).href,
  };
}


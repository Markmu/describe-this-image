import type { MetadataRoute } from "next";
import { publicPages, publicPageUrl } from "@/lib/public-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.entries(publicPages).map(([path, { lastModified }]) => ({
    url: publicPageUrl(path),
    lastModified,
  }));
}

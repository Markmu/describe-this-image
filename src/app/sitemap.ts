import type { MetadataRoute } from "next";
import { publicPages, publicPageUrl } from "@/lib/public-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.keys(publicPages).map(path => ({
    url: publicPageUrl(path),
  }));
}

import { articles } from "./(public)/blog/articles";
import type { MetadataRoute } from "next";
import { publicPages, publicPageUrl } from "@/lib/public-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = Object.entries(publicPages).map(([path, { lastModified }]) => ({
    url: publicPageUrl(path),
    lastModified,
  }));
  return pages.concat(articles.map(({ slug }) => ({
    url: publicPageUrl(`/blog/${slug}`),
    lastModified: "2026-12-12",
  })));
}

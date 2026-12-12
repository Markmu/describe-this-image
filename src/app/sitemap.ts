import { localizedPath, paths, translations } from "@/lib/i18n/routes";
import { articles } from "./(public)/blog/articles";
import type { MetadataRoute } from "next";
import { publicPages, publicPageUrl } from "@/lib/public-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = Object.entries(publicPages).map(([path, { lastModified }]) => ({
    url: publicPageUrl(path),
    lastModified,
  }));
  for (const path of paths) {
    for (const lang of translations) {
      pages.push({ url: publicPageUrl(localizedPath(lang, path)), lastModified: "2026-12-13" });
    }
  }
  return pages.concat(articles.map(({ slug }) => ({
    url: publicPageUrl(`/blog/${slug}`),
    lastModified: "2026-12-12",
  })));
}

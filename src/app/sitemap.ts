import type { MetadataRoute } from "next";
import { localizedPath, paths, translations } from "@/lib/i18n/routes";
import { publicPages, publicPageUrl } from "@/lib/public-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap(path => {
    const original = publicPages[path as keyof typeof publicPages];
    return [
      { url: publicPageUrl(path), lastModified: original?.lastModified ?? "2026-12-13" },
      ...translations.map(lang => ({
        url: publicPageUrl(localizedPath(lang, path)),
        lastModified: "2026-12-13",
      })),
    ];
  });
}

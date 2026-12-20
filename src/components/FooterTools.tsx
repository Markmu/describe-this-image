import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { localizedPath, tools, type Locale, type Tool } from "@/lib/i18n/routes";
import { toolLinks } from "@/lib/tool-links";

export function hasFooterTools(path: string) {
  return toolLinks.some(([href]) => href === path) ||
    ["/image-description-generator", "/ai-image-description", "/how-to-use"].includes(path);
}

export function showBatchInFooterNav(path: string) {
  return path === "/" || !hasFooterTools(path);
}

type Props = {
  batchLabel?: string;
  path: string;
  lang?: Locale;
  heading?: string;
  titles?: Record<Tool, string>;
};

export function FooterTools({ path, lang = "en", heading = "Tools", batchLabel = "Batch descriptions", titles }: Props) {
  if (!hasFooterTools(path)) return null;
  return (
    <nav className="footer-tools" aria-labelledby="footer-tools-title">
      <strong id="footer-tools-title">{heading}</strong>
      {toolLinks.filter(([href]) => href !== "/" && href !== path).map(([href, label]) => (
        <Link key={href} href={localizedPath(lang, href)}>
          {titles?.[tools[href]] ?? label}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      ))}
      {path !== "/" && path !== "/image-description-generator" && (
        <Link href={localizedPath(lang, "/image-description-generator")}>
          {batchLabel}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}

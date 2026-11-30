'use client';

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
export function Footer(){const pathname=usePathname();const compact=pathname.startsWith("/account/");if(pathname==="/admin"||pathname.startsWith("/admin/"))return null;return <footer className={compact ? "reading-footer reading-footer-compact" : "reading-footer"}>
  <div className="footer-top"><p>There’s more to<br/>every image.</p><Link href="/#describer" className="design-button">Find the words <ArrowUpRight size={20}/></Link></div>
  <div className="footer-name" aria-hidden="true">Describe this image.</div>
  <div className="footer-bottom"><p>© 2026 DescribeThisImage</p><nav aria-label="Footer navigation"><Link href="/image-description-generator">Batch tool</Link><Link href="/ai-image-description">Image guide</Link><Link href="/describe-this-image-in-detail">Detailed mode</Link><Link href="/pricing">Pricing</Link><Link href="/privacy">Privacy</Link></nav><p>Look. Describe. Make it yours.</p></div>
  <div className="footer-credits">
    <p className="photo-credit">Sample photography from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>. Descriptions are drafts; review before use.</p>
    {pathname === "/" && (
      <div className="flex flex-wrap items-center gap-3">
        <a
          href="https://aifinderplus.com/item/describe-this-image"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Image
            src="https://aifinderplus.com/badge.svg"
            alt="Feature On aifinderplus.com"
            width={162}
            height={54}
            unoptimized
          />
        </a>
        <a
          href="https://aidirs.org/item/describe-this-image"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Image
            src="https://aidirs.org/badges/badge-listed-dark.svg"
            alt="Listed on AIDirs"
            width={120}
            height={40}
            unoptimized
          />
        </a>
      </div>
    )}
  </div>
</footer>;}

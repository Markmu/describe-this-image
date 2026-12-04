'use client';

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";

const directoryListings: { name: string; href: string; badge?: string }[] = [
  {
    name: "AIFinderPlus",
    href: "https://aifinderplus.com/item/describe-this-image",
    badge: "https://aifinderplus.com/badge.svg",
  },
  {
    name: "AIDirs",
    href: "https://aidirs.org/item/describe-this-image",
    badge: "https://aidirs.org/badges/badge-listed-dark.svg",
  },
  {
    name: "realisticai.io",
    href: "https://realisticai.io",
  },
  {
    name: "Featured on aihuntlist.com",
    href: "https://aihuntlist.com/tool/describe-this-image",
    badge: "https://aihuntlist.com/badge-dark.svg",
  },
  {
    name: "Featured on AITrustList",
    href: "https://aitrustlist.com",
    badge: "https://aitrustlist.com/badge-dark.svg",
  },
  {
    name: "AI Image Describer",
    href: "https://describepicture.cc/",
  },
  {
    name: "What Is Ai Tools",
    href: "https://whatisaitools.com/",
  },
  {
    name: "Listed on AIGOTOOLS",
    href: "https://aigotools.com/en",
    badge: "https://aigotools.com/brand/listed-badge.svg",
  },
];

function advanceDirectoryTrack(track: HTMLUListElement) {
  const end = track.scrollWidth - track.clientWidth;
  if (end <= 0) return;
  if (track.scrollLeft >= end - 1) {
    track.scrollTo({ left: 0, behavior: "instant" });
    return;
  }

  const [first, second] = track.children;
  if (second) {
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    track.scrollBy({ left: step });
  }
}

function FooterDirectories() {
  const trackRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hoverPreference = window.matchMedia("(hover: hover)");
    let timer: number | undefined;
    const visibility = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.intersectionRatio < 0.5) return;

      timer = window.setInterval(() => {
        const interacting = track.matches(":focus-within") || (hoverPreference.matches && track.matches(":hover"));
        if (!document.hidden && !motionPreference.matches && !interacting) {
          advanceDirectoryTrack(track);
        }
      }, 5000);
    }, { threshold: 0.5 });
    visibility.observe(track);

    return () => {
      visibility.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  return (
    <nav className="footer-directories" aria-labelledby="footer-directories-label">
      <p id="footer-directories-label">AI tool directories</p>
      <ul ref={trackRef} className="footer-directory-list" role="list">
        {directoryListings.map(({ name, href, badge }) => (
          <li key={href}>
            <a
              className={badge ? "footer-directory-link" : "footer-directory-link footer-directory-text"}
              href={href}
              title={name}
              target="_blank"
              rel="noopener noreferrer"
            >
              {badge ? <Image src={badge} alt={name} fill unoptimized /> : name}
            </a>
          </li>
        ))}
        <li className="footer-directory-justworks">
          <span className="footer-directory-justworks-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 12.5 L9.5 18 L20 6" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="footer-directory-justworks-copy">
            <span>Listed on</span>
            <a href="https://aijustworks.com/tool/describe-this-image" target="_blank" rel="noopener noreferrer">AI Just Works</a>
            <span>Powered by <a href="https://imqrscan.com" title="IMQRScan QR Code Generator">IMQRScan</a></span>
          </span>
          <Image className="footer-directory-justworks-pixel" src="https://aijustworks.com/badge-img.php?px=1&id=557" alt="" width={1} height={1} unoptimized />
        </li>
      </ul>
    </nav>
  );
}

export function Footer() {
  const pathname = usePathname();
  const compact = pathname.startsWith("/account/");
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <footer className={compact ? "reading-footer reading-footer-compact" : "reading-footer"}>
      <div className="footer-top">
        <p>There’s more to<br />every image.</p>
        <Link href="/#describer" className="design-button">
          Find the words <ArrowUpRight size={20} />
        </Link>
      </div>
      <div className="footer-name" aria-hidden="true">Describe this image.</div>
      <div className="footer-bottom">
        <p>© 2026 DescribeThisImage</p>
        <nav aria-label="Footer navigation">
          <Link href="/image-description-generator">Batch tool</Link>
          <Link href="/ai-image-description">Image guide</Link>
          <Link href="/describe-this-image-in-detail">Detailed mode</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <p>Look. Describe. Make it yours.</p>
      </div>
      <div className="footer-credits">
        <p className="photo-credit">
          Sample photography from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>. Descriptions are drafts; review before use.
        </p>
        {pathname === "/" && <FooterDirectories />}
      </div>
    </footer>
  );
}

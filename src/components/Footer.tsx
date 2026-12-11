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
  {
    name: "Featured on aat.ee",
    href: "https://www.aat.ee/?ref=badge",
    badge: "https://www.aat.ee/images/badges/featured-badge-light.svg",
  },
  {
    name: "Featured on Launchbison",
    href: "https://launchbison.com",
    badge: "https://launchbison.com/badge-light.png",
  },
  {
    name: "Featured on LaunchZone",
    href: "https://launchzone.co/tools/describe-this-image",
    badge: "https://launchzone.co/badges/classic-light.svg",
  },
  {
    name: "Describe This Image on Nick Launches",
    href: "https://nicklaunches.com/products/describe-this-image/",
    badge: "https://nicklaunches.com/badges/featured.png",
  },
  {
    name: "Listed on Uno Directory",
    href: "https://uno.directory",
    badge: "https://uno.directory/uno-directory.svg",
  },
  {
    name: "Huzzler Embed Badge",
    href: "https://huzzler.so/products/JkQjcREOmf/describethisimage-com?utm_source=huzzler_product_website&utm_medium=badge&utm_campaign=free_listing",
    badge: "https://huzzler.so/assets/images/embeddable-badges/featured-light.png",
  },
  {
    name: "OpenHunts Club Member",
    href: "https://openhunts.com",
    badge: "https://cdn.openhunts.com/badges/club.webp",
  },
  {
    name: "Featured on Desifounder",
    href: "https://desifounder.com/spotlight/project/3ez?ref=badge",
    badge: "https://desifounder.com/badge/3ez.svg?theme=light",
  },
  {
    name: "Describe This Image on SaaSGrow",
    href: "https://saasgrow.app?ref=describethisimage.com",
    badge: "https://saasgrow.app/api/badge?type=featured&style=light",
  },
  {
    name: "Featured on LaunchIt",
    href: "https://launchit.fast",
    badge: "https://launchit.fast/img/launching.svg",
  },
  {
    name: "Featured on SaaSCity",
    href: "https://saascity.io",
    badge: "https://saascity.io/badges/featured-light.svg",
  },
  {
    name: "Launch List Badge",
    href: "https://launch-list.org/product/describe-this-image",
    badge: "https://launch-list.org/badges/svg/launch_list_badge_launching_soon.svg",
  },
  {
    name: "Listed on PostLaunchKit",
    href: "https://postlaunchkit.com/directory/",
  },
  {
    name: "Listed on IndieTools",
    href: "https://www.indietools.app/products/describe-this-image",
    badge: "https://www.indietools.app/badges/listed-on-indietools-light.png",
  },
  {
    name: "ShowMySites Badge",
    href: "https://www.showmysites.com",
    badge: "https://www.showmysites.com/static/backlink/name_logo.webp",
  },
  {
    name: "ListYourProject Badge",
    href: "https://www.listyourproject.com",
    badge: "https://www.listyourproject.com/static/backlink/listyourproject_name_logo.webp",
  },
  {
    name: "Describe This Image, Featured on StartupAccelerator",
    href: "https://startupaccelerator.dev/project/describe-this-image?ref=badge&p=Z5RHRSE736",
    badge: "https://startupaccelerator.dev/badge/557.svg",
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

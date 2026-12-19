"use client";

import { FooterTools, hasFooterTools, showBatchInFooterNav } from "./FooterTools";
import type { LayoutCopy } from "@/lib/i18n/layout";
import { localizedPath, resolvePage, type LocalPath } from "@/lib/i18n/routes";
import Image from "next/image";
import Link from "next/link";
import { SupportEmail } from "@/components/SupportEmail";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";

const directoryListings: {
  name: string;
  href: string;
  rel?: string;
  badge?: { src: string; width: number; height: number; displayWidth?: number; darkSrc?: string };
}[] = [
  {
    name: "aat.ee Top 1 Daily Winner",
    href: "https://www.aat.ee/projects/describe-this-image",
    badge: {
      src: "https://open-launch.com/images/badges/top1-dark.svg",
      width: 195,
      height: 44,
      displayWidth: 195,
    },
  },
  {
    name: "AIFinderPlus",
    href: "https://aifinderplus.com/item/describe-this-image",
    badge: { src: "https://aifinderplus.com/badge.svg", width: 240, height: 80 },
  },
  {
    name: "AIDirs",
    href: "https://aidirs.org/item/describe-this-image",
    badge: { src: "https://aidirs.org/badges/badge-listed-dark.svg", width: 120, height: 40 },
  },
  {
    name: "realisticai.io",
    href: "https://realisticai.io",
  },
  {
    name: "Featured on aihuntlist.com",
    href: "https://aihuntlist.com/tool/describe-this-image",
    badge: { src: "https://aihuntlist.com/badge-dark.svg", width: 200, height: 54 },
  },
  {
    name: "Featured on AITrustList",
    href: "https://aitrustlist.com",
    badge: { src: "https://aitrustlist.com/badge-dark.svg", width: 200, height: 54 },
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
    badge: { src: "https://aigotools.com/brand/listed-badge.svg", width: 206, height: 48 },
  },
  {
    name: "Featured on Launchbison",
    href: "https://launchbison.com",
    badge: { src: "https://launchbison.com/badge-light.png", width: 276, height: 88 },
  },
  {
    name: "Featured on LaunchZone",
    href: "https://launchzone.co/tools/describe-this-image",
    badge: { src: "https://launchzone.co/badges/classic-light.svg", width: 150, height: 48 },
  },
  {
    name: "Describe This Image on Nick Launches",
    href: "https://nicklaunches.com/products/describe-this-image/",
    badge: { src: "https://nicklaunches.com/badges/featured.png", width: 480, height: 112 },
  },
  {
    name: "Listed on Uno Directory",
    href: "https://uno.directory",
    badge: { src: "https://uno.directory/uno-directory.svg", width: 146, height: 44 },
  },
  {
    name: "Huzzler Embed Badge",
    href: "https://huzzler.so/products/JkQjcREOmf/describethisimage-com?utm_source=huzzler_product_website&utm_medium=badge&utm_campaign=free_listing",
    badge: {
      src: "https://huzzler.so/assets/images/embeddable-badges/featured-light.png",
      width: 560,
      height: 194,
    },
  },
  {
    name: "OpenHunts Club Member",
    href: "https://openhunts.com",
    badge: { src: "https://cdn.openhunts.com/badges/club.webp", width: 486, height: 105 },
  },
  {
    name: "Featured on Desifounder",
    href: "https://desifounder.com/spotlight/project/3ez?ref=badge",
    badge: { src: "https://desifounder.com/badge/3ez.svg?theme=light", width: 250, height: 54 },
  },
  {
    name: "Describe This Image on SaaSGrow",
    href: "https://saasgrow.app?ref=describethisimage.com",
    badge: { src: "https://saasgrow.app/api/badge?type=featured&style=light", width: 240, height: 54 },
  },
  {
    name: "Featured on LaunchIt",
    href: "https://launchit.fast",
    badge: { src: "https://launchit.fast/img/launching.svg", width: 200, height: 54 },
  },
  {
    name: "Featured on SaaSCity",
    href: "https://saascity.io",
    badge: { src: "https://saascity.io/badges/featured-light.svg", width: 210, height: 80 },
  },
  {
    name: "Launch List Badge",
    href: "https://launch-list.org/product/describe-this-image",
    badge: {
      src: "https://launch-list.org/badges/svg/launch_list_badge_launching_soon.svg",
      width: 260,
      height: 85,
    },
  },
  {
    name: "Listed on PostLaunchKit",
    href: "https://postlaunchkit.com/directory/",
  },
  {
    name: "Listed on IndieTools",
    href: "https://www.indietools.app/products/describe-this-image",
    badge: {
      src: "https://www.indietools.app/badges/listed-on-indietools-light.png",
      width: 470,
      height: 150,
    },
  },
  {
    name: "ShowMySites Badge",
    href: "https://www.showmysites.com",
    badge: { src: "https://www.showmysites.com/static/backlink/name_logo.webp", width: 200, height: 40 },
  },
  {
    name: "ListYourProject Badge",
    href: "https://www.listyourproject.com",
    badge: {
      src: "https://www.listyourproject.com/static/backlink/listyourproject_name_logo.webp",
      width: 200,
      height: 40,
    },
  },
  {
    name: "Describe This Image, Featured on StartupAccelerator",
    href: "https://startupaccelerator.dev/project/describe-this-image?ref=badge&p=Z5RHRSE736",
    badge: { src: "https://startupaccelerator.dev/badge/557.svg", width: 250, height: 54 },
  },
  {
    name: "Describe This Image on InventList",
    href: "https://inventlist.com/sites/describe-this-image",
    badge: {
      src: "https://inventlist.com/sites/describe-this-image/badge/listed",
      darkSrc: "https://inventlist.com/sites/describe-this-image/badge/listed?theme=dark",
      width: 180,
      height: 54,
    },
  },
  {
    name: "Featured on ToolPilot",
    href: "https://www.toolpilot.ai/",
    badge: { src: "https://www.toolpilot.ai/cdn/shop/files/f-w.png", width: 300, height: 66 },
  },
  {
    name: "Listed on DevPages",
    href: "https://devpages.io",
    badge: { src: "https://devpages.io/badges/listed-on-devpages-dark.svg", width: 200, height: 54 },
  },
  {
    name: "AI Toolz Dir",
    href: "https://www.aitoolzdir.com",
  },
  {
    name: "BuiltByIndies",
    href: "https://builtbyindies.com/products/describe-this-image?utm_source=badge&utm_medium=embed&utm_campaign=live",
    badge: {
      src: "https://builtbyindies.com/badge/80373a49-afba-4a22-a857-420d4848a278.svg",
      width: 250,
      height: 60,
    },
  },
  {
    name: "Featured on ListBulb",
    href: "https://www.listbulb.com/tools/describe-this-image",
    rel: "noopener",
    badge: { src: "https://www.listbulb.com/featured-on-listbulb-light.svg", width: 720, height: 240 },
  },
  {
    name: "Listed on Tool Index",
    href: "https://toolindex.net/?ref=badge",
    rel: "nofollow noopener",
    badge: { src: "https://toolindex.net/badges/listed-on-toolindex.svg", width: 200, height: 54 },
  },
  {
    name: "Featured on Starter Best",
    href: "https://starterbest.com",
    badge: { src: "https://starterbest.com/badages-awards.svg", width: 184, height: 54 },
  },
  {
    name: "Listed on ToolRain",
    href: "https://toolrain.com/item/describe-this-image",
    badge: { src: "https://toolrain.com/badges/badge-listed-light.svg", width: 150, height: 44 },
  },
  {
    name: "Featured on NewTool.site",
    href: "https://newtool.site/item/describe-this-image?utm_source=describethisimage.com",
    rel: "noopener",
    badge: { src: "https://newtool.site/badges/newtool-light.svg", width: 210, height: 54 },
  },
  {
    name: "Featured on 新趣集",
    href: "https://xinquji.com",
    badge: { src: "https://xinquji.com/badge", width: 200, height: 54 },
  },
  {
    name: "Fazier badge",
    href: "https://fazier.com",
    badge: {
      src: "https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=launched&theme=dark",
      width: 103,
      height: 44,
      // Narrower than the 3:1 cell: keep it at its native 103x44 instead of scaling to the cell width.
      displayWidth: 103,
    },
  },
  {
    name: "We Are Founders",
    href: "https://www.wearefounders.uk/",
    rel: "noopener",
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
    const visibility = new IntersectionObserver(
      ([entry]) => {
        window.clearInterval(timer);
        if (entry.intersectionRatio < 0.5) return;

        timer = window.setInterval(() => {
          const interacting =
            track.matches(":focus-within") || (hoverPreference.matches && track.matches(":hover"));
          if (!document.hidden && !motionPreference.matches && !interacting) {
            advanceDirectoryTrack(track);
          }
        }, 5000);
      },
      { threshold: 0.5 },
    );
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
        {directoryListings.map(({ name, href, rel, badge }) => {
          const image = badge && (
            <Image
              src={badge.src}
              alt={name}
              width={badge.width}
              height={badge.height}
              unoptimized
              style={
                badge.displayWidth
                  ? { width: badge.displayWidth, height: "auto", maxWidth: "100%" }
                  : undefined
              }
            />
          );

          return (
            <li
              key={href}
              style={badge?.displayWidth ? { flexBasis: `min(${badge.displayWidth}px, 100%)` } : undefined}
            >
              <a
                className={badge ? "footer-directory-link" : "footer-directory-link footer-directory-text"}
                href={href}
                title={name}
                target="_blank"
                rel={rel ?? "noopener noreferrer"}
              >
                {image ? (
                  badge?.darkSrc ? (
                    <picture>
                      <source media="(prefers-color-scheme: dark)" srcSet={badge.darkSrc} />
                      {image}
                    </picture>
                  ) : (
                    image
                  )
                ) : (
                  name
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Footer({ copy }: { copy?: LayoutCopy }) {
  const pathname = usePathname();
  const path = resolvePage(pathname)?.path ?? pathname;
  const href = (p: LocalPath) => localizedPath(copy?.lang ?? "en", p);
  const compact = pathname.startsWith("/account/");
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <footer className={compact ? "reading-footer reading-footer-compact" : "reading-footer"}>
      <div className="footer-top">
        <p>
          {copy?.text.story ?? (
            <>
              There’s more to
              <br />
              every image.
            </>
          )}
        </p>
        <Link href={href("/") + "#describer"} className="design-button">
          {copy?.text.start ?? "Find the words"} <ArrowUpRight size={20} />
        </Link>
      </div>
      <div className="footer-name" aria-hidden="true">
        Describe this image.
      </div>
      <FooterTools
        path={path}
        lang={copy?.lang}
        titles={copy?.titles}
        heading={copy?.ui.tools}
        batchLabel={copy?.t.batch}
      />
      <div className="footer-bottom">
        <p>© 2026 DescribeThisImage</p>
        <nav aria-label={copy?.text.menu ?? "Footer navigation"}>
          {showBatchInFooterNav(path) && (
            <Link href={href("/image-description-generator")}>
              {copy?.t.batch ?? "Batch AI image description generator"}
            </Link>
          )}
          <Link href={href("/ai-image-description")}>
            {copy?.t.formats ?? "AI image description formats"}
          </Link>
          {!hasFooterTools(path) && (
            <Link href={href("/describe-this-image-in-detail")}>
              {copy?.titles.detailed ?? "Describe this image in detail"}
            </Link>
          )}
          <Link href={href("/pricing")}>{copy?.t.pricing ?? "Pricing"}</Link>
          <Link href={href("/blog")}>{copy?.t.blog ?? "Blog"}</Link>
          <Link href={href("/terms")}>{copy?.t.terms ?? "Terms"}</Link>
          <Link href={href("/refund-policy")}>{copy?.t.refund ?? "Refund policy"}</Link>
          <Link href={href("/privacy")}>{copy?.t.privacy ?? "Privacy"}</Link>
        </nav>
        <p>
          {copy?.text.support ?? "Support"}
          <br />
          <SupportEmail />
        </p>
      </div>
      <div className="footer-credits">
        <p className="photo-credit">
          {!copy && "Sample photography from "}
          <a href="https://unsplash.com" target="_blank" rel="noreferrer">
            Unsplash
          </a>{" "}
          · {copy?.ui.check ?? "Descriptions are drafts; review before use."}
        </p>
        {pathname === "/" && <FooterDirectories />}
      </div>
    </footer>
  );
}

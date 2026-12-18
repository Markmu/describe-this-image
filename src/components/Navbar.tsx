'use client';

import { CreditBalance } from "@/components/AuthProvider";
import { resolvePage } from "@/lib/i18n/routes";
import { SiteLanguage } from "./SiteLanguage";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Aperture, ChevronDown } from "lucide-react";
import { UserAuthButton } from "./UserAuthButton";

const tools = [
  ["/", "AI image describer"],
  ["/alt-text-generator", "Alt text generator"],
  ["/image-caption-generator", "Image caption generator"],
  ["/image-to-prompt", "Image to prompt"],
  ["/extract-text-from-image", "Extract text from image"],
  ["/chat-with-image", "Chat with image"],
  ["/describe-this-image-in-detail", "Detailed description"],
];
const links = [
  ["/image-description-generator", "Batch descriptions"],
  ["/how-to-use", "Guide"],
  ["/blog", "Blog"],
  ["/pricing", "Pricing"],
];

export function Navbar() {
  const pathname = usePathname();
  const page = resolvePage(pathname);
  const [menu, setMenu] = useState<{ path: string; mobile: boolean } | null>(null);
  const expanded = menu?.path === pathname;
  const mobileOpen = expanded && menu.mobile;
  const toolsOpen = expanded && !menu.mobile;
  const trigger = useRef<HTMLButtonElement>(null);
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setMenu(null);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [expanded]);

  function renderLink([href, label]: string[]) {
    return (
      <Link href={href} key={href} onClick={() => setMenu(null)} aria-current={pathname === href ? "page" : undefined}>
        {label}
      </Link>
    );
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return (
    <header ref={header} className="site-masthead" onKeyDown={event => {
      if (event.key === "Escape" && expanded) {
        setMenu(null);
        (mobileOpen ? trigger : toolsTrigger).current?.focus();
      }
    }}>
      <Link href="/" className="site-wordmark" aria-label="DescribeThisImage home" onClick={() => setMenu(null)}>
        <Aperture aria-hidden="true" size={25}/><span>Describe<br/>this image.</span>
      </Link>
      <nav aria-label="Main navigation" className="site-navigation">
        <div className="nav-tools" onBlur={event => {
          if (toolsOpen && !event.currentTarget.contains(event.relatedTarget)) setMenu(null);
        }}>
          <button ref={toolsTrigger} aria-controls="tool-links" aria-expanded={toolsOpen}
            onClick={() => setMenu(toolsOpen ? null : { path: pathname, mobile: false })}>
            Tools <ChevronDown size={16} aria-hidden="true"/>
          </button>
          <div id="tool-links" hidden={!toolsOpen}>{tools.map(renderLink)}</div>
        </div>
        {links.map(renderLink)}
      </nav>
      {page && <SiteLanguage {...page} />}
      <CreditBalance />
      <div className="site-account">
        <UserAuthButton/>
        <Link href="/#describer" className="site-start">Start creating <ArrowUpRight size={18}/></Link>
      </div>
      <button ref={trigger} className="site-menu-trigger" aria-controls="mobile-navigation" aria-expanded={mobileOpen}
        onClick={() => setMenu(mobileOpen ? null : { path: pathname, mobile: true })}>
        {mobileOpen ? "Close" : "Menu"}<span aria-hidden="true">{mobileOpen ? "−" : "+"}</span>
      </button>
      <div id="mobile-navigation" className="site-mobile-menu" hidden={!mobileOpen}>
        <nav aria-label="Mobile navigation">{[...tools, ...links].map(renderLink)}</nav>
        <UserAuthButton/>
      </div>
    </header>
  );
}

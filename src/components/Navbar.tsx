"use client";

import { resolveAccount } from "@/lib/account/navigation";
import { CreditBalance } from "@/components/AuthProvider";
import type { LayoutCopy } from "@/lib/i18n/layout";
import { localizedPath, tools, resolvePage } from "@/lib/i18n/routes";
import { SiteLanguage } from "./SiteLanguage";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Aperture, ChevronDown } from "lucide-react";
import { UserAuthButton } from "./UserAuthButton";

import { toolLinks } from "@/lib/tool-links";

const links = [
  ["/image-description-generator", "Batch descriptions", "batch"],
  ["/how-to-use", "Guide", "guide"],
  ["/blog", "Blog", "blog"],
  ["/pricing", "Pricing", "pricing"],
] as const;

export function Navbar({ copy }: { copy?: LayoutCopy }) {
  const lang = copy?.lang ?? "en";
  const home = localizedPath(lang, "/");
  const menuTools = toolLinks.map(([path, label]) => [
    localizedPath(lang, path),
    copy?.titles[tools[path]] ?? label,
  ]);
  const menuLinks = links.map(([path, label, key]) => [localizedPath(lang, path), copy?.t[key] ?? label]);
  const pathname = usePathname();
  const page = resolvePage(pathname);
  const account = resolveAccount(pathname);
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
      <Link
        href={href}
        key={href}
        onClick={() => setMenu(null)}
        aria-current={pathname === href ? "page" : undefined}
      >
        {label}
      </Link>
    );
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return (
    <header
      ref={header}
      className="site-masthead"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          setMenu(null);
          (mobileOpen ? trigger : toolsTrigger).current?.focus();
        }
      }}
    >
      <Link
        href={home}
        className="site-wordmark"
        aria-label={copy?.t.home ?? "DescribeThisImage home"}
        onClick={() => setMenu(null)}
      >
        <Aperture aria-hidden="true" size={25} />
        <span>
          Describe
          <br />
          this image.
        </span>
      </Link>
      <nav aria-label={copy?.text.menu ?? "Main navigation"} className="site-navigation">
        <div
          className="nav-tools"
          onBlur={(event) => {
            if (toolsOpen && !event.currentTarget.contains(event.relatedTarget)) setMenu(null);
          }}
        >
          <button
            ref={toolsTrigger}
            aria-controls="tool-links"
            aria-expanded={toolsOpen}
            onClick={() => setMenu(toolsOpen ? null : { path: pathname, mobile: false })}
          >
            {copy?.ui.tools ?? "Tools"} <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div id="tool-links" hidden={!toolsOpen}>
            {menuTools.map(renderLink)}
          </div>
        </div>
        {menuLinks.map(renderLink)}
      </nav>
      {page && <SiteLanguage label={copy?.ui.site} {...page} />}
      {account && <SiteLanguage lang={lang} path="/" section={account.section} label={copy?.ui.site} />}
      <CreditBalance label={copy?.ui.credits} />
      <div className="site-account">
        <UserAuthButton loginLabel={copy?.ui.login} />
      </div>
      <button
        ref={trigger}
        className="site-menu-trigger"
        aria-controls="mobile-navigation"
        aria-expanded={mobileOpen}
        onClick={() => setMenu(mobileOpen ? null : { path: pathname, mobile: true })}
      >
        {mobileOpen ? (copy?.text.close ?? "Close") : (copy?.text.menu ?? "Menu")}
        <span aria-hidden="true">{mobileOpen ? "−" : "+"}</span>
      </button>
      <div id="mobile-navigation" className="site-mobile-menu" hidden={!mobileOpen}>
        <nav aria-label={copy?.text.menu ?? "Mobile navigation"}>
          {[...menuTools, ...menuLinks].map(renderLink)}
        </nav>
        <UserAuthButton loginLabel={copy?.ui.login} />
      </div>
    </header>
  );
}

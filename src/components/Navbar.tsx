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

const resources = {
  en: "Resources", zh: "资源", "zh-tw": "資源", ja: "リソース", ko: "자료",
  es: "Recursos", fr: "Ressources", de: "Ressourcen", it: "Risorse", pt: "Recursos", ru: "Ресурсы",
};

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
  const [batch, guide, blog, pricing] = menuLinks;
  const pathname = usePathname();
  const page = resolvePage(pathname);
  const account = resolveAccount(pathname);
  const [menu, setMenu] = useState<{ path: string; kind: "mobile" | "tools" | "resources" } | null>(null);
  const expanded = menu?.path === pathname;
  const mobileOpen = expanded && menu.kind === "mobile";
  const resourcesTrigger = useRef<HTMLButtonElement>(null);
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
          (mobileOpen ? trigger : menu.kind === "tools" ? toolsTrigger : resourcesTrigger).current?.focus();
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
        {(["tools", "resources"] as const).map((kind) => {
          const open = expanded && menu.kind === kind;
          const isTools = kind === "tools";
          return (
            <div key={kind} className="nav-tools" onBlur={(event) => {
              if (open && !event.currentTarget.contains(event.relatedTarget)) setMenu(null);
            }}>
              <button
                ref={isTools ? toolsTrigger : resourcesTrigger}
                aria-controls={kind + "-links"}
                aria-expanded={open}
                onClick={() => setMenu(open ? null : { path: pathname, kind })}
              >
                {isTools ? (copy?.ui.tools ?? "Tools") : resources[lang]}
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <div id={kind + "-links"} hidden={!open}>
                {(isTools ? [batch, ...menuTools] : [guide, blog]).map(renderLink)}
              </div>
            </div>
          );
        })}
        {renderLink(pricing)}
      </nav>
      {page && <SiteLanguage label={copy?.ui.site} {...page} />}
      {account && <SiteLanguage lang={lang} path="/" section={account.section} label={copy?.ui.site} />}
      <CreditBalance label={copy?.ui.credits} membersOnly={page?.path === "/"} />
      <div className="site-account">
        <UserAuthButton loginLabel={copy?.ui.login} />
      </div>
      <button
        ref={trigger}
        className="site-menu-trigger"
        aria-controls="mobile-navigation"
        aria-expanded={mobileOpen}
        onClick={() => setMenu(mobileOpen ? null : { path: pathname, kind: "mobile" })}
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

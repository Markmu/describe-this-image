import { CreditBalance } from "@/components/AuthProvider";
import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Aperture } from "lucide-react";
import { messages } from "@/lib/i18n/messages";
import { labels } from "@/lib/i18n/labels";
import { library } from "@/lib/i18n/library";
import {
  locales,
  localizedPath,
  toolPaths,
  translations,
  tools,
  type ToolPath,
  type LocalPath,
} from "@/lib/i18n/routes";
import { pageMetadata, publicPageUrl } from "@/lib/public-pages";
import { PageIntro } from "@/components/PageIntro";
import { SiteLanguage } from "@/components/SiteLanguage";
import { UserAuthButton } from "@/components/UserAuthButton";
import { SupportEmail } from "@/components/SupportEmail";
import { LocalWorkspace } from "@/components/image-tools/LocalWorkspace";
import { LocalPlans } from "./LocalPlans";
import { BatchWorkspace } from "../(public)/image-description-generator/BatchWorkspace";
import { FooterTools, showBatchInFooterNav } from "@/components/FooterTools";
import { articles } from "../(public)/blog/articles";
import { JsonLd } from "@/components/JsonLd";
import { SAMPLE_IMAGES } from "@/data/samples";
import { PrivacyExtensionSection } from "./PrivacyExtensionSection";

type Props = { params: Promise<{ lang: string }> };
const samples: Partial<Record<LocalPath, string>> = {
  "/": "landscape",
  "/alt-text-generator": "product",
  "/image-to-prompt": "portrait",
  "/image-caption-generator": "landscape",
  "/describe-this-image-in-detail": "infographic",
  "/chat-with-image": "infographic",
  "/ai-image-description": "product",
  "/image-description-generator": "product",
  "/how-to-use": "landscape",
};
export function localizedTool(path: LocalPath) {
  const task = tools[path as ToolPath];
  const post = articles.find((a) => "/blog/" + a.slug === path);
  async function data(params: Props["params"]) {
    const { lang } = await params;
    const code = translations.find((key) => key === lang);
    if (!code) notFound();
    const [dict, docs] = await Promise.all([messages(code), library(code)]);
    const entry = docs[path];
    const t = labels(code);
    const title = task ? dict.titles[task] : entry.title;
    const description = task ? dict.content[task] : entry.description;
    return {
      ...dict,
      lang: code,
      title,
      description,
      t,
      docs,
      blocks: entry.blocks,
      extension: entry.extension,
    };
  }
  async function generateMetadata({ params }: Props) {
    const { lang, title, description } = await data(params);
    const metadata = pageMetadata(
      localizedPath(lang, path),
      { title, description },
      path,
      locales[lang].og,
    );
    if (post) metadata.openGraph = { ...metadata.openGraph, type: "article" };
    return metadata;
  }
  async function Page({ params }: Props) {
    const { lang, title, description, t, docs, blocks, extension, ui, titles } =
      await data(params);
    const href = (p: LocalPath) => localizedPath(lang, p);
    const nav: LocalPath[] = [
      ...toolPaths,
      "/image-description-generator",
      "/how-to-use",
      "/ai-image-description",
      "/blog",
      "/pricing",
    ];
    const name = (p: LocalPath) =>
      (
        ({
          "/": t.home,
          "/blog": t.blog,
          "/image-description-generator": t.batch,
          "/pricing": t.pricing,
          "/how-to-use": t.guide,
          "/ai-image-description": t.formats,
          "/privacy": t.privacy,
          "/terms": t.terms,
          "/refund-policy": t.refund,
        }) as Partial<Record<LocalPath, string>>
      )[p] ??
      titles[tools[p as ToolPath]] ??
      docs[p].title;
    const trail: LocalPath[] =
      path === "/" ? [] : post ? ["/", "/blog", path] : ["/", path];
    const image = SAMPLE_IMAGES.find(
      (img) => img.id === (post?.sample ?? samples[path]),
    );
    const first = blocks.findIndex((b) => b.kind === "h2");
    const action = (post?.tool ?? "/") as LocalPath;
    const related: LocalPath[] = path === "/"
      ? articles.map(article => `/blog/${article.slug}` as LocalPath)
      : post ? [post.related] : [];
    const legal = ["/privacy", "/refund-policy", "/terms"].includes(path);
    // The privacy page's Chrome extension section sits right before its last heading ("Privacy questions"),
    // so the contact section stays last. The blocks themselves are not edited, which keeps every
    // language's block sequence identical.
    const extensionBefore = extension
      ? Math.max(0, blocks.map((b) => b.kind).lastIndexOf("h2"))
      : -1;
    const withExtension = (nodes: React.ReactNode[]) =>
      extension
        ? [
            ...nodes.slice(0, extensionBefore),
            <PrivacyExtensionSection key="chrome-extension" data={extension} />,
            ...nodes.slice(extensionBefore),
          ]
        : nodes;
    return (
      <>
        <header className="site-masthead local-header">
          <Link className="site-wordmark" href={href("/")} lang="en">
            <Aperture aria-hidden size={25} />
            <span>
              Describe
              <br />
              this image.
            </span>
          </Link>
          <SiteLanguage lang={lang} path={path} label={ui.site} />
          <div className="local-login">
            <CreditBalance label={ui.credits} />
            <UserAuthButton loginLabel={ui.login} />
          </div>
        </header>
        <nav className="local-tools" aria-label={ui.tools}>
          {nav.map((item) => (
            <Link
              key={item}
              href={href(item)}
              aria-current={item === path ? "page" : undefined}
            >
              {name(item)}
            </Link>
          ))}
        </nav>
        <main
          id="main-content"
          className={
            "reading-page local-page" +
            (path === "/pricing" ? " pricing-page" : "")
          }
        >
          {trail.length > 0 && (
            <nav aria-label={title} className="text-sm text-stone-700">
              <JsonLd
                data={{
                  "@context": "https://schema.org",
                  "@type": "BreadcrumbList",
                  itemListElement: trail.map((p, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    name: p === path ? title : name(p),
                    item: publicPageUrl(href(p)),
                  })),
                }}
              />
              <ol className="flex flex-wrap gap-2">
                {trail.map((p) => (
                  <li key={p}>
                    {p !== "/" && " / "}
                    {p === path ? (
                      <span aria-current="page">{title}</span>
                    ) : (
                      <Link className="underline" href={href(p)}>
                        {name(p)}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <PageIntro compact title={title}>
            <p>{description}</p>
            {task && <p>{ui.offer}</p>}
          </PageIntro>
          {task && (
            <LocalWorkspace
              sample={
                path === "/"
                  ? {
                      alt: blocks[13].text,
                      short: blocks[15].text,
                      detailed: blocks[17].text,
                      social: blocks[19].text,
                    }
                  : undefined
              }
              key={path}
              task={task}
              ui={ui}
              lang={lang}
            />
          )}
          {path === "/pricing" && <LocalPlans lang={lang} ui={ui} />}
          {path === "/image-description-generator" && (
            <BatchWorkspace lang={lang} ui={ui} />
          )}
          {post && (
            <JsonLd
              data={{
                "@context": "https://schema.org",
                "@type": "BlogPosting",
                headline: title,
                description,
                inLanguage: locales[lang].tag,
                mainEntityOfPage: publicPageUrl(href(path)),
              }}
            />
          )}
          <article className="local-copy">
            {legal && (
              <Link className="underline" href={path}>
                {t.original} (English)
              </Link>
            )}
            {extension && (
              <p className="underline">
                <a href="#chrome-extension">
                  {extension.heading} <span aria-hidden="true">↓</span>
                </a>
              </p>
            )}
            {(path === "/terms" || path === "/refund-policy") && (
              <p className="flex gap-4 underline">
                <a href="https://www.creem.io/buyer-terms">Creem · {t.terms}</a>
                <a href="https://www.creem.io/contact">Creem</a>
                <Link href="/account/billing">Manage billing (EN)</Link>
              </p>
            )}
            {path === "/blog" ? (
              <>
                <p>{blocks[0].text}</p>
                {articles.map((a, i) => {
                  const articlePath = ("/blog/" + a.slug) as LocalPath;
                  return (
                    <section key={a.slug}>
                      <h2>
                        <Link href={href(articlePath)}>
                          {docs[articlePath].title}
                        </Link>
                      </h2>
                      <p>{blocks[2 * i + 2].text}</p>
                    </section>
                  );
                })}
              </>
            ) : withExtension(
              blocks.map(({ kind, text }, i) => {
                if (
                  i === 0 &&
                  (task || post || path === "/pricing") &&
                  kind === "p"
                )
                  return null;
                if (kind === "h2")
                  return (
                    <section key={i}>
                      <h2>{text}</h2>
                      {image && i === first && (
                        <Image
                          src={image.fullUrl}
                          width={image.width}
                          height={image.height}
                          alt={
                            blocks.find((b) => b.kind === "figcaption")?.text ??
                            title
                          }
                          sizes="(max-width:850px) 90vw, 760px"
                        />
                      )}
                      {path === "/extract-text-from-image" && i === first && (
                        <blockquote lang="en">
                          Maple Café
                          <br />
                          Tea 3.00
                          <br />
                          Toast 4.50
                          <br />
                          Total 7.50
                        </blockquote>
                      )}
                    </section>
                  );
                if (kind === "summary")
                  return (
                    <details key={i}>
                      <summary>{text.replace(/\s*\+$/, "")}</summary>
                      <p>{blocks[i + 1]?.text}</p>
                    </details>
                  );
                if (blocks[i - 1]?.kind === "summary") return null;
                if (kind === "h3" || kind === "h4")
                  return <h3 key={i}>{text}</h3>;
                if (kind === "dt")
                  return (
                    <p key={i}>
                      <strong>{text}</strong>
                    </p>
                  );
                if (kind === "blockquote" || kind === "dd")
                  return <blockquote key={i}>{text}</blockquote>;
                return <p key={i}>{text}</p>;
              }),
            )}
            {path === "/" && (
              <section>
                <h2>{t.pricing}</h2>
                <p>{ui.offer}</p>
                <Link className="underline" href={href("/pricing")}>
                  {t.pricing}
                </Link>
              </section>
            )}
            {(post ||
              path === "/how-to-use" ||
              path === "/ai-image-description") && (
              <Link className="design-button" href={href(action)}>
                {action === "/" ? titles.home : name(action)}
              </Link>
            )}
            {path === "/blog/alt-text-vs-caption" && (
              <Link className="underline" href={href("/alt-text-generator")}>{name("/alt-text-generator")}</Link>
            )}
            {related.length > 0 && (
              <aside>
                <h3>{t.blog}</h3>
                {related.map((p) => (
                  <p key={p}>
                    <Link href={href(p)} className="underline">
                      {docs[p].title}
                    </Link>
                  </p>
                ))}
              </aside>
            )}
          </article>
        </main>
        <footer>
          <FooterTools path={path} lang={lang} heading={ui.tools} batchLabel={t.batch} titles={titles} />
          <div className="local-tools">
            <span>© Describe This Image</span>
            <SupportEmail />
            {(
              [
                "/pricing",
                "/blog",
                "/image-description-generator",
                "/privacy",
                "/terms",
                "/refund-policy",
              ] as const
            ).filter(p => p !== "/image-description-generator" || showBatchInFooterNav(path)).map((p) => (
              <Link key={p} href={href(p)}>
                {name(p)}
              </Link>
            ))}
          </div>
        </footer>
      </>
    );
  }
  return { Page, generateMetadata };
}

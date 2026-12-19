import { accountCopy } from "@/lib/i18n/account";
import { BlogArticle } from "@/components/BlogArticle";
import { HomeMethod, HomeClosing } from "@/components/HomeSections";
import { DescriptionExample } from "@/components/DescriptionExample";
import { ReadingMotion } from "@/components/ReadingMotion";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Breadcrumbs } from "@/components/PublicBreadcrumbs";
import { BlogGuides } from "@/components/BlogGuides";
import { HomeReadingWorkspace } from "@/components/HomeReadingWorkspace";
import { DescriberTool } from "@/components/DescriberTool";
import { ImageWorkspace } from "@/components/image-tools/ImageWorkspace";
import { layoutText } from "@/lib/i18n/layout";
import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import { messages } from "@/lib/i18n/messages";
import { labels } from "@/lib/i18n/labels";
import { library } from "@/lib/i18n/library";
import {
  locales,
  localizedPath,
  translations,
  tools,
  type ToolPath,
  type LocalPath,
} from "@/lib/i18n/routes";
import { pageMetadata, publicPageUrl } from "@/lib/public-pages";
import { PageIntro } from "@/components/PageIntro";
import { AddToChromeButton } from "@/components/ChromeExtensionButton";
import { LocalPlans } from "./LocalPlans";
import { BatchWorkspace } from "../(public)/image-description-generator/BatchWorkspace";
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
    const metadata = pageMetadata(localizedPath(lang, path), { title, description }, path, locales[lang].og);
    if (post) metadata.openGraph = { ...metadata.openGraph, type: "article" };
    return metadata;
  }
  async function Page({ params }: Props) {
    const { lang, title, description, t, docs, blocks, extension, ui, titles } = await data(params);
    const { strings } = await accountCopy(lang);
    const href = (p: LocalPath) => localizedPath(lang, p);
    const copy = { lang, ui, t, titles, text: layoutText(lang) };
    const home = docs["/"].blocks;
    const workspace = {
      ...copy,
      title,
      description,
      landscape: {
        alt: home[13].text,
        short: home[15].text,
        detailed: home[17].text,
        social: home[19].text,
      },
    };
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
    const trail: LocalPath[] = path === "/" ? [] : post ? ["/", "/blog", path] : ["/", path];
    const image = SAMPLE_IMAGES.find((img) => img.id === (post?.sample ?? samples[path]));
    const first = blocks.findIndex((b) => b.kind === "h2");
    const action = (post?.tool ?? "/") as LocalPath;
    const related: LocalPath[] =
      path === "/" ? articles.map((article) => `/blog/${article.slug}` as LocalPath) : [];
    const legal = ["/privacy", "/refund-policy", "/terms"].includes(path);
    // The privacy page's Chrome extension section sits right before its last heading ("Privacy questions"),
    // so the contact section stays last. The blocks themselves are not edited, which keeps every
    // language's block sequence identical.
    const extensionBefore = extension ? Math.max(0, blocks.map((b) => b.kind).lastIndexOf("h2")) : -1;
    const breadcrumbs = trail.length > 0 && (
      <Breadcrumbs
        label={title}
        items={trail.map((p) => ({
          path: href(p),
          name: p === path ? title : name(p),
        }))}
      />
    );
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
        <Navbar copy={copy} />
        <main
          id="main-content"
          className={
            path === "/"
              ? "editorial-home local-page"
              : "reading-page local-page" + (path === "/pricing" ? " pricing-page" : "")
          }
        >
          {!post && breadcrumbs}
          {path === "/" ? (
            <HomeReadingWorkspace copy={workspace}>
              <div className="editorial-heading">
                <h2 id="workspace-title">{blocks[0].text}</h2>
                <p>
                  {ui.upload} · {ui.output}
                </p>
              </div>
            </HomeReadingWorkspace>
          ) : (
            !post && (
              <PageIntro compact={!!task} title={title}>
                <p>{description}</p>
                {task && <p>{ui.offer}</p>}
                {path === "/image-description-generator" && <AddToChromeButton />}
              </PageIntro>
            )
          )}
          {task === "prompt" || task === "ocr" || task === "qa" ? (
            <ImageWorkspace key={path} task={task} copy={workspace} />
          ) : (
            path !== "/" &&
            (task || path === "/how-to-use" || path === "/ai-image-description") && (
              <DescriberTool
                key={path}
                localeCopy={workspace}
                initialSampleId="landscape"
                fixedMode={!!task}
                initialMode={task === "short" || task === "alt" ? task : "detailed"}
              />
            )
          )}
          {path === "/pricing" && <LocalPlans starter={strings["Starter Pack"]} lang={lang} ui={ui} />}
          {path === "/image-description-generator" && <BatchWorkspace lang={lang} ui={ui} />}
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
          {path === "/" ? (
            <>
              <ReadingMotion />
              <HomeMethod lang={lang} title={blocks[1].text} guide={t.guide}>
                <p className="reading-statement">{blocks[2].text}</p>
                {[3, 5, 7].map((i) => (
                  <div key={i}>
                    <h3>{blocks[i].text}</h3>
                    <p>{blocks[i + 1].text}</p>
                  </div>
                ))}
              </HomeMethod>
              <div className="description-content home-description-content">
                <section id="image-description-examples">
                  <h2>{blocks[9].text}</h2>
                  <p>{blocks[10].text}</p>
                  {image && (
                    <DescriptionExample
                      sample={{ ...image, title: blocks[11].text, outputs: workspace.landscape }}
                      labels={ui}
                    />
                  )}
                  {[20, 23, 27, 32].map((start, i) => (
                    <div key={start} className="description-topic">
                      <h3>{blocks[start].text}</h3>
                      <div>
                        {blocks.slice(start + 1, [23, 27, 32, 35][i]).map((b) => (
                          <p key={b.text}>{b.text}</p>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="description-topic">
                    <h3>{t.blog}</h3>
                    <div>
                      {related.map((p) => (
                        <p key={p}>
                          <Link href={href(p)}>{docs[p].title}</Link>
                        </p>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
              <HomeClosing
                starter={strings["Starter Pack"]}
                copy={copy}
                faqTitle={blocks[35].text}
                questions={blocks.flatMap((b, i) =>
                  b.kind === "summary" ? [[b.text.replace(/\s*\+$/, ""), blocks[i + 1].text]] : [],
                )}
              />
            </>
          ) : path === "/blog" ? (
            <BlogGuides
              entries={articles.map((a, i) => {
                const p = ("/blog/" + a.slug) as LocalPath;
                return { href: href(p), title: docs[p].title, summary: blocks[2 * i + 2].text };
              })}
            />
          ) : post ? (
            <BlogArticle
              breadcrumbs={breadcrumbs}
              title={title}
              description={description}
              image={image}
              alt={title}
            >
              {blocks.map(({ kind, text }, i) => {
                if (i === 0 && kind === "p") return null;
                if (kind === "h2")
                  return (
                    <h2 key={i} className="text-3xl text-balance">
                      {text}
                    </h2>
                  );
                if (kind === "blockquote")
                  return (
                    <blockquote
                      key={i}
                      className="bg-[var(--paper-soft)] p-5 font-serif text-xl whitespace-pre-wrap sm:p-8"
                    >
                      {text}
                    </blockquote>
                  );
                return (
                  <p key={i} className="text-lg leading-relaxed">
                    {text}
                  </p>
                );
              })}
              <Link className="design-button w-fit max-w-full" href={href(action)}>
                {name(action)}
              </Link>
              {path === "/blog/alt-text-vs-caption" && (
                <Link className="underline" href={href("/alt-text-generator")}>
                  {name("/alt-text-generator")}
                </Link>
              )}
              <p>
                {t.blog} ·{" "}
                <Link className="underline" href={href(post.related)}>
                  {docs[post.related].title}
                </Link>
              </p>
            </BlogArticle>
          ) : (
            <article className="local-copy">
              {legal && (
                <Link className="underline" href={path}>
                  {t.original} ({new Intl.DisplayNames([locales[lang].tag], { type: "language" }).of("en")})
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
                  <Link href={`/account/${lang}/billing`}>{strings["Manage billing"]}</Link>
                </p>
              )}
              {withExtension(
                blocks.map(({ kind, text }, i) => {
                  if (i === 0 && (task || path === "/pricing") && kind === "p") return null;
                  if (kind === "h2")
                    return (
                      <section key={i}>
                        <h2>{text}</h2>
                        {image && i === first && (
                          <Image
                            src={image.fullUrl}
                            width={image.width}
                            height={image.height}
                            alt={blocks.find((b) => b.kind === "figcaption")?.text ?? title}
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
                  if (kind === "h3" || kind === "h4") return <h3 key={i}>{text}</h3>;
                  if (kind === "dt")
                    return (
                      <p key={i}>
                        <strong>{text}</strong>
                      </p>
                    );
                  if (kind === "blockquote" || kind === "dd") return <blockquote key={i}>{text}</blockquote>;
                  return <p key={i}>{text}</p>;
                }),
              )}
              {(path === "/how-to-use" || path === "/ai-image-description") && (
                <Link className="design-button" href={href(action)}>
                  {action === "/" ? titles.home : name(action)}
                </Link>
              )}
            </article>
          )}
        </main>
        <Footer copy={copy} />
      </>
    );
  }
  return { Page, generateMetadata };
}

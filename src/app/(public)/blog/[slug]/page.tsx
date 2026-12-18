import { languageUrls } from "@/lib/i18n/routes";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { SAMPLE_IMAGES } from "@/data/samples";
import { publicPageUrl, SITE_NAME, SITE_ORIGIN } from "@/lib/public-pages";
import { articles } from "../articles";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}

async function getArticle(params: Props["params"]) {
  const { slug } = await params;
  const article = articles.find(item => item.slug === slug);
  if (!article) notFound();
  return article;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, description, slug, sample } = await getArticle(params);
  const url = publicPageUrl(`/blog/${slug}`);
  const image = SAMPLE_IMAGES.find(item => item.id === sample);
  const images = [publicPageUrl(image?.fullUrl ?? "/images/editorial/describe-this-image-og.jpg")];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: languageUrls(`/blog/${slug}`, SITE_ORIGIN) },
    openGraph: { type: "article", siteName: SITE_NAME, title, description, url, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function ArticlePage({ params }: Props) {
  const article = await getArticle(params);
  const related = articles.find(item => "/blog/" + item.slug === article.related)!;
  const image = SAMPLE_IMAGES.find(item => item.id === article.sample);
  return (
    <main id="main-content" className="reading-page">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: article.title,
        description: article.description,
        mainEntityOfPage: publicPageUrl(`/blog/${article.slug}`),
        image: image && publicPageUrl(image.fullUrl),
      }} />
      <article className="mx-auto grid max-w-3xl gap-9">
        <PublicBreadcrumbs
          trail={["/", "/blog"]}
          current={{ path: `/blog/${article.slug}`, name: article.title }}
        />
        <h1 className="text-4xl text-balance md:text-6xl">{article.title}</h1>
        <p className="font-serif text-2xl">{article.description}</p>
        {image && (
          <Image src={image.fullUrl} width={image.width} height={image.height} alt={image.outputs.alt}
            sizes="(min-width: 850px) 768px, 95vw" loading="eager" fetchPriority="high" />
        )}
        {article.sections.map(({ heading, body, paragraphs, example }) => (
          <section key={heading} className="grid gap-4">
            <h2 className="text-3xl text-balance">{heading}</h2>
            {[body, ...(paragraphs ?? []), ...(example ? ["> " + example] : [])].map(text =>
              text.startsWith("> ") ? (
                <blockquote key={text} className="bg-[var(--paper-soft)] p-5 font-serif text-xl whitespace-pre-wrap sm:p-8">
                  {text.slice(2)}
                </blockquote>
              ) : <p key={text} className="text-lg leading-relaxed">{text}</p>
            )}
          </section>
        ))}
        <Link className="design-button w-fit" href={article.tool}>{article.action}</Link>
        {article.slug === "alt-text-vs-caption" && <Link className="underline underline-offset-4" href="/alt-text-generator">Draft alt text for the same image</Link>}
        <p>Read next: <Link className="underline underline-offset-4" href={article.related}>{related.title}</Link></p>
      </article>
    </main>
  );
}

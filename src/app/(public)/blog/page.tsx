import Image from "next/image";
import Link from "next/link";
import { PageIntro } from "@/components/PageIntro";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { publicPageMetadata } from "@/lib/public-pages";
import { articles } from "./articles";

export const metadata = publicPageMetadata("/blog");

export default function BlogPage() {
  const [featured, ...guides] = articles;

  return (
    <main id="main-content" className="reading-page">
      <PublicBreadcrumbs trail={["/", "/blog"]} />
      <PageIntro title="Image writing guides">
        <p>Who will read your image description, and what will they need to do next? A shopper choosing a watch needs to distinguish two straps. A speaker describing a chart needs a comparison the audience can follow. Pick a guide below and try the exercise with a photo of your own.</p>
      </PageIntro>
      <Link href={`/blog/${featured.slug}`} className="group grid items-center bg-[var(--paper-soft)] md:grid-cols-2">
        <Image src="/images/editorial/product.jpg" alt="Two watches showing the dial and case back"
          width={1600} height={1162} loading="eager" fetchPriority="high" sizes="(min-width: 768px) 46vw, 95vw" />
        <div className="grid gap-5 p-6 lg:p-14">
          <h2 className="text-3xl text-balance group-hover:underline lg:text-5xl">{featured.title}</h2>
          <p className="max-w-prose">{featured.summary}</p>
        </div>
      </Link>
      <ul className="mt-8 divide-y divide-black/20">
        {guides.map(article => (
          <li key={article.slug}>
            <Link href={`/blog/${article.slug}`} className="group grid gap-3 py-7 md:grid-cols-2 md:gap-[6%]">
              <h2 className="text-2xl text-balance group-hover:underline lg:text-3xl">{article.title}</h2>
              <p className="max-w-prose">{article.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

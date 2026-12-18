import { BlogGuides } from "@/components/BlogGuides";
import { PageIntro } from "@/components/PageIntro";
import { PublicBreadcrumbs } from "@/components/PublicBreadcrumbs";
import { publicPageMetadata } from "@/lib/public-pages";
import { articles } from "./articles";

export const metadata = publicPageMetadata("/blog");

export default function BlogPage() {

  return (
    <main id="main-content" className="reading-page">
      <PublicBreadcrumbs trail={["/", "/blog"]} />
      <PageIntro title="Image writing guides">
        <p>Who will read your image description, and what will they need to do next? A shopper choosing a watch needs to distinguish two straps. A speaker describing a chart needs a comparison the audience can follow. Pick a guide below and try the exercise with a photo of your own.</p>
      </PageIntro>
      <BlogGuides entries={articles.map(({slug,title,summary}) => ({href: `/blog/${slug}`, title, summary}))} />
    </main>
  );
}

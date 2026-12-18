import Image from "next/image";
import Link from "next/link";

export function BlogGuides({ entries }: { entries: { href: string; title: string; summary: string }[] }) {
  const [featured, ...guides] = entries;
  return (
    <>
      <Link
        href={featured.href}
        className="group grid grid-cols-1 items-center bg-[var(--paper-soft)] md:grid-cols-2"
      >
        <Image
          src="/images/editorial/product.jpg"
          className="w-full min-w-0"
          alt=""
          width={1600}
          height={1162}
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 768px) 46vw, 95vw"
        />
        <div className="grid min-w-0 grid-cols-1 gap-5 p-6 lg:p-14">
          <h2 className="text-3xl text-balance group-hover:underline lg:text-5xl">{featured.title}</h2>
          <p className="max-w-prose">{featured.summary}</p>
        </div>
      </Link>
      <ul className="mt-8 divide-y divide-black/20">
        {guides.map((article) => (
          <li key={article.href}>
            <Link
              href={article.href}
              className="group grid grid-cols-1 gap-3 py-7 md:grid-cols-2 md:gap-[6%]"
            >
              <h2 className="text-2xl text-balance group-hover:underline lg:text-3xl">{article.title}</h2>
              <p className="max-w-prose">{article.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { publicPages, publicPageUrl } from "@/lib/public-pages";

type BreadcrumbItem = { path: string; name: string };

export function PublicBreadcrumbs({
  trail,
  current,
}: {
  trail: (keyof typeof publicPages)[];
  current?: BreadcrumbItem;
}) {
  const items: BreadcrumbItem[] = trail.map((path) => ({
    path,
    name: path === "/" ? "Home" : publicPages[path].title,
  }));
  if (current) items.push(current);

  return <Breadcrumbs items={items} />;
}

export function Breadcrumbs({ items, label = "Breadcrumb" }: { items: BreadcrumbItem[]; label?: string }) {
  return (
    <nav aria-label={label} className="text-sm text-stone-700">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: items.map(({ path, name }, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name,
            item: publicPageUrl(path),
          })),
        }}
      />
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map(({ path, name }, index) => (
          <li key={path} className="flex items-baseline gap-2">
            {index > 0 && <span aria-hidden="true">/</span>}
            {index === items.length - 1 ? (
              <span aria-current="page">{name}</span>
            ) : (
              <Link href={path} className="underline underline-offset-4">
                {name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

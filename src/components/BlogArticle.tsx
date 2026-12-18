import type { ReactNode } from "react";
import Image from "next/image";
import type { SampleImage } from "@/data/samples";

export function BlogArticle({
  breadcrumbs,
  title,
  description,
  image,
  alt,
  children,
}: {
  breadcrumbs: ReactNode;
  title: string;
  description: string;
  image?: SampleImage;
  alt?: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto grid grid-cols-1 max-w-3xl gap-9 [overflow-wrap:anywhere]">
      {breadcrumbs}
      <h1 className="text-4xl text-balance md:text-6xl">{title}</h1>
      <p className="font-serif text-2xl">{description}</p>
      {image && (
        <Image
          src={image.fullUrl}
          width={image.width}
          height={image.height}
          alt={alt ?? image.outputs.alt}
          className="min-w-0 w-full"
          sizes="(min-width: 850px) 768px, 95vw"
          loading="eager"
          fetchPriority="high"
        />
      )}
      {children}
    </article>
  );
}

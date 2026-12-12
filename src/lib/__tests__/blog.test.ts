import test from "node:test";
import assert from "node:assert/strict";
import { articles } from "../../app/(public)/blog/articles";

for (const article of articles) {
  test("Blog content and keyword coverage for " + article.slug, () => {
    const matches = (text: string) => text.toLowerCase().includes(article.keyword.toLowerCase());
    assert.ok(article.title.length <= 60 && matches(article.title));
    assert.ok(matches(article.description));
    assert.ok(article.sections.filter(section => matches(section.heading)).length >= 2);
    const body = article.sections.flatMap(section =>
      [section.body, ...(section.paragraphs ?? []), section.example ?? ""]
    ).join(" ");
    const words = body.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
    assert.ok(words >= 1200 && words <= 1800, String(words));
  });
}

import type { LocalPath, Translation } from "./routes";

/** The Chrome extension section of the privacy page. Only "/privacy" carries it. */
export type PrivacyExtension = {
  heading: string;
  /**
   * The paragraphs under the heading: the full section where `translated` is true, otherwise a
   * single short note pointing to the English and Simplified Chinese versions. All current
   * languages carry the full text.
   */
  paragraphs: string[];
  translated: boolean;
};
type Entry = {
  title: string;
  description: string;
  blocks: { kind: string; text: string }[];
  extension?: PrivacyExtension;
};
export type Library = Record<LocalPath, Entry>;
const dictionaries = {
  zh: () => import("./content/zh.json"),
  "zh-tw": () => import("./content/zh-tw.json"),
  de: () => import("./content/de.json"),
  ja: () => import("./content/ja.json"),
  ko: () => import("./content/ko.json"),
  fr: () => import("./content/fr.json"),
  es: () => import("./content/es.json"),
  pt: () => import("./content/pt.json"),
  it: () => import("./content/it.json"),
  ru: () => import("./content/ru.json"),
};
export async function library(lang: Translation): Promise<Library> {
  return (await dictionaries[lang]()).default;
}

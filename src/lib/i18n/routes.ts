export const locales = {
  en: { name: "English", tag: "en", output: "English", og: "en_US" },
  zh: { name: "简体中文", tag: "zh-Hans", output: "Chinese", og: "zh_CN" },
  es: { name: "Español", tag: "es", output: "Spanish", og: "es_ES" },
  ja: { name: "日本語", tag: "ja", output: "Japanese", og: "ja_JP" },
  "zh-tw": {
    name: "繁體中文",
    tag: "zh-Hant",
    output: "Traditional Chinese",
    og: "zh_TW",
  },
  fr: { name: "Français", tag: "fr", output: "French", og: "fr_FR" },
  ko: { name: "한국어", tag: "ko", output: "Korean", og: "ko_KR" },
  de: { name: "Deutsch", tag: "de", output: "German", og: "de_DE" },
  pt: { name: "Português", tag: "pt", output: "Portuguese", og: "pt_BR" },
  it: { name: "Italiano", tag: "it", output: "Italian", og: "it_IT" },
  ru: { name: "Русский", tag: "ru", output: "Russian", og: "ru_RU" },
} as const;
export type Locale = keyof typeof locales;
export type Translation = Exclude<Locale, "en">;
export const translations = Object.keys(locales).filter(
  (key): key is Translation => key !== "en",
);
export const tools = {
  "/": "home",
  "/alt-text-generator": "alt",
  "/image-caption-generator": "short",
  "/describe-this-image-in-detail": "detailed",
  "/image-to-prompt": "prompt",
  "/extract-text-from-image": "ocr",
  "/chat-with-image": "qa",
} as const;
export type ToolPath = keyof typeof tools;
export type Tool = (typeof tools)[ToolPath];
export const toolPaths = Object.keys(tools) as ToolPath[];
export const pages = [
  "/pricing",
  "/image-description-generator",
  "/how-to-use",
  "/ai-image-description",
  "/blog",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/blog/alt-text-vs-caption",
  "/blog/batch-image-descriptions-csv",
  "/blog/etsy-listing-photo-descriptions",
  "/blog/extract-text-from-receipts",
  "/blog/image-to-prompt-examples",
  "/blog/pte-describe-image-practice",
  "/blog/questions-to-ask-about-an-image",
  "/blog/shopify-product-image-alt-text",
] as const;
export type LocalPath = ToolPath | (typeof pages)[number];
export const paths: LocalPath[] = [...toolPaths, ...pages];
export function localizedPath(lang: Locale, path: LocalPath) {
  return lang === "en" ? path : "/" + lang + (path === "/" ? "" : path);
}
export function resolvePage(
  pathname: string,
): { lang: Locale; path: LocalPath } | null {
  const lang =
    translations.find(
      (code) =>
        pathname === "/" + code || pathname.startsWith("/" + code + "/"),
    ) ?? "en";
  const path =
    lang === "en" ? pathname : pathname.slice(lang.length + 1) || "/";
  return paths.find((item) => path === item)
    ? { lang, path: path as LocalPath }
    : null;
}
export function languageUrls(path: string, origin: string) {
  if (!paths.includes(path as LocalPath)) return undefined;
  const en = new URL(path, origin).href;
  return Object.fromEntries([
    ["en", en],
    ["x-default", en],
    ...translations.map((lang) => [
      locales[lang].tag,
      new URL(localizedPath(lang, path as LocalPath), origin).href,
    ]),
  ]);
}

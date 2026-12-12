import type { Translation, Tool } from "./routes";
type Dictionary = {
  ui: typeof import("./zh.json").ui;
  titles: Record<Tool, string>;
  content: Record<Tool, string>;
  example: Record<Tool, string>;
  tips: Record<Tool, string>;
};
const dictionaries = {
  zh: () => import("./zh.json"),
  "zh-tw": () => import("./zh-tw.json"),
  ja: () => import("./ja.json"),
  ko: () => import("./ko.json"),
  es: () => import("./es.json"),
  fr: () => import("./fr.json"),
  de: () => import("./de.json"),
  it: () => import("./it.json"),
  pt: () => import("./pt.json"),
  ru: () => import("./ru.json"),
};
export async function messages(lang: Translation): Promise<Dictionary> {
  return (await dictionaries[lang]()).default;
}
export type Labels = Dictionary["ui"];

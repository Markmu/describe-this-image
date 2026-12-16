// Output languages match the website's 11 supported output languages (src/lib/i18n/routes.ts): `output` is the
// value sent to the API, `name` the native name shown in the menu, `tag` the BCP 47 tag for lang="" attributes
// (so 简体中文 and 繁體中文 use the right glyph variants). These are independent of the interface language.
export const LANGUAGES = Object.freeze([
  { output: "English", name: "English", tag: "en" },
  { output: "Chinese", name: "简体中文", tag: "zh-Hans" },
  { output: "Traditional Chinese", name: "繁體中文", tag: "zh-Hant" },
  { output: "Spanish", name: "Español", tag: "es" },
  { output: "Japanese", name: "日本語", tag: "ja" },
  { output: "French", name: "Français", tag: "fr" },
  { output: "Korean", name: "한국어", tag: "ko" },
  { output: "German", name: "Deutsch", tag: "de" },
  { output: "Portuguese", name: "Português", tag: "pt" },
  { output: "Italian", name: "Italiano", tag: "it" },
  { output: "Russian", name: "Русский", tag: "ru" },
]);
export const LANGUAGE_OUTPUTS = LANGUAGES.map(language => language.output);

// The four ordinary text types come from one generation; the three tasks are billed separately.
export const ORDINARY_TYPES = Object.freeze(["alt", "short", "detailed", "social"]);
export const TASK_TYPES = Object.freeze(["prompt", "ocr", "qa"]);
export const SINGLE_TYPES = Object.freeze([...ORDINARY_TYPES, ...TASK_TYPES]);
export const MAX_QUESTION_LENGTH = 500;
export const MAX_BATCH = 50;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/** Shared generation identity: ordinary types share one request, tasks are separate, Q&A is per question. */
export function taskKey(type, question = "") {
  if (ORDINARY_TYPES.includes(type)) return "text";
  if (type === "qa") return `qa:${question.trim()}`;
  return type;
}

/** Page-images mode offers only the four shared types: a task remembered from single-image mode is treated as ALT, for display and for the request. */
export function batchType(type) {
  return ORDINARY_TYPES.includes(type) ? type : "alt";
}

export function isSupportedType(type) {
  return IMAGE_TYPES.includes(type);
}

export function extensionForType(type) {
  return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[type] ?? null;
}

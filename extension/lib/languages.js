// Output languages match the website's 11 supported output languages (src/lib/i18n/routes.ts).
export const LANGUAGES = Object.freeze([
  { output: "English", name: "English" },
  { output: "Chinese", name: "简体中文" },
  { output: "Traditional Chinese", name: "繁體中文" },
  { output: "Spanish", name: "Español" },
  { output: "Japanese", name: "日本語" },
  { output: "French", name: "Français" },
  { output: "Korean", name: "한국어" },
  { output: "German", name: "Deutsch" },
  { output: "Portuguese", name: "Português" },
  { output: "Italian", name: "Italiano" },
  { output: "Russian", name: "Русский" },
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

export function isSupportedType(type) {
  return IMAGE_TYPES.includes(type);
}

export function extensionForType(type) {
  return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[type] ?? null;
}

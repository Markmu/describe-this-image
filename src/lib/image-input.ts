import { locales } from "./i18n/routes";
export const IMAGE_SIZE_ERROR = "Images must be 10 MB or smaller.";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const LANGUAGES: string[] = Object.values(locales).map(locale => locale.output);
export const OUTPUT_MODES = ["detailed", "short", "alt", "social"] as const;
export type OutputMode = typeof OUTPUT_MODES[number];
export type ImageTask = "prompt" | "ocr" | "qa";
export type ImageTaskOptions = { task: ImageTask; language?: string; question?: string };
export type ImageOutputs = Record<OutputMode, string> & { task?: ImageTask };
export const TASK_LABELS = { prompt: "Image prompt", ocr: "Extracted text", qa: "Answer" };

export function taskProblem(task: unknown, question: unknown, batch: boolean) {
  if (batch || (task !== "prompt" && task !== "ocr" && task !== "qa")) return "Choose a supported single-image task.";
  if (task === "qa") {
    if (typeof question !== "string" || !question.trim() || question.length > 500 || question.includes("\0") || /[\uD800-\uDFFF]/u.test(question)) {
      return "Enter a question of 1 to 500 characters.";
    }
  } else if (question !== undefined) return "Questions require the image Q&A tool.";
  return null;
}

export function validateImageFile(file: Pick<File, "type" | "size">): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Choose a JPG, PNG, WebP, or GIF image.";
  if (file.size === 0) return "This file is empty. Choose another image.";
  if (file.size > MAX_IMAGE_BYTES) return IMAGE_SIZE_ERROR;
  return null;
}

export function publicImageUrl(input: string): URL {
  const url = new URL(input);
  const host = url.hostname.toLowerCase();
  // Fetching happens in the browser, with CORS and no credentials. No server URL proxy.
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":") ||
      /(^|\.)(localhost|local|internal|test|invalid)$/.test(host)) {
    throw new Error("Use a public HTTPS image URL, or upload the file.");
  }
  return url;
}

export function csvCell(value: string): string {
  // Spreadsheet applications interpret formula prefixes even inside quoted CSV fields.
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function descriptionCsv(rows: { fileName: string; language: string; outputs: ImageOutputs }[]): string {
  const header = ["File name", "Language", "Alt text", "Caption", "Detailed description", "Social caption"];
  const data = rows.map(({ fileName, language, outputs }) => [
    fileName, language, outputs.alt, outputs.short, outputs.detailed, outputs.social,
  ]);
  return "\uFEFF" + [header, ...data].map(row => row.map(csvCell).join(",")).join("\r\n");
}

export const MAX_DESCRIPTION_CHARS = 12000;
export function validCharacterLimit(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_DESCRIPTION_CHARS;
}

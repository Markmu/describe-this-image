// Spreadsheet-safe CSV. Formula prefixes are neutralized even inside quoted fields,
// matching the website's own exporter (src/lib/image-input.ts csvCell).
export const CSV_HEADER = Object.freeze(["File name", "Original alt", "Language", "Alt text", "Caption", "Detailed description", "Social caption"]);
export const MISSING_ALT_MARKER = "[missing]";

export function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** rows: [{ fileName, originalAlt: string | null, language, outputs: { alt, short, detailed, social } }] */
export function buildCsv(rows) {
  const data = rows.map(({ fileName, originalAlt, language, outputs }) => [
    fileName, originalAlt === null || originalAlt === undefined ? MISSING_ALT_MARKER : originalAlt, language,
    outputs.alt, outputs.short, outputs.detailed, outputs.social,
  ]);
  return "\uFEFF" + [CSV_HEADER, ...data].map(row => row.map(csvCell).join(",")).join("\r\n");
}

export function downloadCsv(content, fileName = "image-descriptions.csv") {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = fileName; link.rel = "noopener";
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

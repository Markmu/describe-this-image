import { publicPages, publicPageUrl, SITE_NAME } from "@/lib/public-pages";

export function GET() {
  const pageLinks = Object.entries(publicPages).map(
    ([path, { title, llmsSummary }]) => `- [${title}](${publicPageUrl(path)}): ${llmsSummary}`,
  );

  const body = [
    `# ${SITE_NAME}`,
    "",
    "> Describe This Image is an AI image describer that turns pictures into detailed descriptions, captions, alt text, and social media copy in eight languages.",
    "",
    "## Pages",
    "",
    ...pageLinks,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

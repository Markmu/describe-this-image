import { localizedTool } from "@/app/[lang]/localizedTool";

const { Page, generateMetadata } = localizedTool(
  "/blog/extract-text-from-receipts",
);
export { Page as default, generateMetadata };

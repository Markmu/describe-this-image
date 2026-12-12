import { localizedTool } from "@/app/[lang]/localizedTool";

const { Page, generateMetadata } = localizedTool(
  "/blog/batch-image-descriptions-csv",
);
export { Page as default, generateMetadata };

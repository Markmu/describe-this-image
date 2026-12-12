import { localizedTool } from "@/app/[lang]/localizedTool";

const { Page, generateMetadata } = localizedTool(
  "/describe-this-image-in-detail",
);
export { Page as default, generateMetadata };

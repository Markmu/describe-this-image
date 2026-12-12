import { localizedTool } from "@/app/[lang]/localizedTool";

const { Page, generateMetadata } = localizedTool(
  "/image-description-generator",
);
export { Page as default, generateMetadata };

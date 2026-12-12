import { localizedTool } from "@/app/[lang]/localizedTool";

const { Page, generateMetadata } = localizedTool(
  "/blog/questions-to-ask-about-an-image",
);
export { Page as default, generateMetadata };

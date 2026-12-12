import Guide from "./Guide";
import { ToolPage } from "@/components/image-tools/ToolPage";
import { DescriberTool } from "@/components/DescriberTool";
import { publicPageMetadata } from "@/lib/public-pages";

const path = "/alt-text-generator";
export const metadata = publicPageMetadata(path);

export default function Page() {
  return (
    <ToolPage
      path={path}
      guide={<Guide />}
      title="Alt Text Generator"
      intro="Write a text alternative for a photo, product shot or illustration. Check what the picture adds to the page before pasting the result into the alt field."
      heading="Two ways to describe a watch photo"
      note="For a listing, mention the face and reverse view. For a lesson on flat lays, describe the diagonal arrangement and gray backdrop."
      sampleId="product"
      output="alt"
      faq={[
        ["What if the image is a link?", "If the image is the only content of a link, name the destination, such as “Shop pale strap watches”."],
        ["Does a decorative photo need a description?", "For a purely decorative image, use an empty alt attribute (alt=\"\"). Leave the attribute in place so assistive software can skip the image."],
        ["How long should my alt text be?", "Start with one sentence. For complex charts, put a table in the page body and point readers to it."],
      ]}
    >
      <DescriberTool initialMode="alt" fixedMode initialSampleId="product" />
    </ToolPage>
  );
}

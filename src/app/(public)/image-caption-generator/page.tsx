import Guide from "./Guide";
import { ToolPage } from "@/components/image-tools/ToolPage";
import { DescriberTool } from "@/components/DescriberTool";
import { publicPageMetadata } from "@/lib/public-pages";

const path = "/image-caption-generator";
export const metadata = publicPageMetadata(path);

export default function Page() {
  return (
    <ToolPage
      path={path}
      guide={<Guide />}
      title="Image Caption Generator"
      intro="Turn a photo into a short sentence for a gallery, article or newsletter. Choose a language, upload your image and copy the caption."
      heading="A caption for a landscape"
      note="The river gives the sentence a subject and a verb. The cliffs and sky place the scene. For a travel journal, add the location from your notes."
      sampleId="landscape"
      output="short"
      faq={[
        ["Can I add a date or credit?", "Add confirmed details after copying the caption. Keep photographer credits on a separate line."],
        ["How do I caption a series?", "Choose one detail that changes between frames. For a river walk, try the bend, the bank and the cliff face as the subjects of three captions."],
        ["Where does a caption go?", "Place it next to the image where everyone can read it. On a webpage, a figcaption inside the same figure associates the text with the photo."],
      ]}
    >
      <DescriberTool initialMode="short" fixedMode initialSampleId="landscape" />
    </ToolPage>
  );
}

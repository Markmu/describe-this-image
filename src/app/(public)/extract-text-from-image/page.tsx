import Guide from "./Guide";
import { ToolPage } from "@/components/image-tools/ToolPage";
import { ImageWorkspace } from "@/components/image-tools/ImageWorkspace";
import { publicPageMetadata } from "@/lib/public-pages";

const path = "/extract-text-from-image";
export const metadata = publicPageMetadata(path);

export default function Page() {
  return (
    <ToolPage
      path={path}
      guide={<Guide />}
      title="Extract Text from Image"
      intro="Copy printed words from screenshots, receipts and signs. Upload a clear image, extract the text and check names and numbers against the original."
      heading="Read a café receipt"
      note="Check decimal points and the order of items. Here the two amounts add up to 7.50."
      faq={[
        ["How can I improve transcription?", "Crop away unrelated text, straighten the page and upload a version where you can read the smallest letters."],
        ["Will line breaks survive copying?", "The copy button preserves returned line breaks. Check reading order on pages with columns before pasting into a spreadsheet."],
        ["Can I extract handwriting?", "Legible handwriting can work. Compare similar characters such as O and 0 with the image and verify uncertain words."],
      ]}
    >
      <ImageWorkspace task="ocr" />
    </ToolPage>
  );
}

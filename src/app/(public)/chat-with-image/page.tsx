import { ToolPage } from "@/components/image-tools/ToolPage";
import { ImageWorkspace } from "@/components/image-tools/ImageWorkspace";
import { publicPageMetadata } from "@/lib/public-pages";

const path = "/chat-with-image";
export const metadata = publicPageMetadata(path);

export default function Page() {
  return (
    <ToolPage
      path={path}
      title="Chat with Image"
      intro="Ask a question about one image. Point to a region, compare two objects or ask which details you can verify from a screenshot."
      heading="What types of charts can I see?"
      note="The dashboard shows cyan bar charts and line graphs. The labels are too small to identify the metrics or their values."
      sampleId="infographic"
      faq={[
        ["Can I ask another question?", "Keep the image selected and submit another question. Include the detail you mean in each question. Each answer uses a separate request."],
        ["How do I ask about one area?", "Use a position and a visible feature. Try “What is behind the top edge of the monitor?”"],
        ["Can I recover exact chart values?", "Use a close crop with readable axes and data labels. Check numbers against the source data before citing them."],
      ]}
    >
      <ImageWorkspace task="qa" />
    </ToolPage>
  );
}

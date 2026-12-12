import Guide from "./Guide";
import { ToolPage } from "@/components/image-tools/ToolPage";
import { ImageWorkspace } from "@/components/image-tools/ImageWorkspace";
import { publicPageMetadata } from "@/lib/public-pages";

const path = "/image-to-prompt";
export const metadata = publicPageMetadata(path);

export default function Page() {
  return (
    <ToolPage
      path={path}
      guide={<Guide />}
      title="Image to Prompt"
      intro="Turn a reference photo into a prompt for an image generator. Capture framing, light and palette, then change the details for your next composition."
      heading="Direct the light in a portrait"
      note="Front-facing studio portrait, dark crew-neck top, hair pulled back. Blue side light across the face and hair, pale violet background, eyes toward the camera."
      sampleId="portrait"
      faq={[
        ["How do I change the mood?", "Keep the pose and replace “blue side light” with “soft amber window light”. Compare the shadows before changing the framing."],
        ["Where can I use the prompt?", "Copy the plain text into your image generator. Set the aspect ratio and model options there."],
        ["Will the new image match the original?", "A prompt describes visual choices. The generator chooses details such as facial features, textures and exact placement."],
      ]}
    >
      <ImageWorkspace task="prompt" />
    </ToolPage>
  );
}

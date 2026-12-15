import { NextRequest, NextResponse } from "next/server";
import { HttpError, readLimitedJson } from "@/lib/http";
import { generationReady } from "@/lib/image-description";
import { createImageUpload } from "@/lib/image-upload";
import { rateLimit } from "@/lib/request-limit";
import { extensionIdentity } from "@/lib/extension/grants";
import { extensionErrorResponse, extensionHeaders } from "@/lib/extension/http";

// Same signed R2 PUT ticket as the website, issued to the extension's verified user.
export async function POST(request: NextRequest) {
  try {
    const identity = await extensionIdentity(request);
    const { type, size, batch } = await readLimitedJson(request, 1024);
    if (typeof type !== "string" || typeof size !== "number" || typeof batch !== "boolean") {
      throw new HttpError(400, "Choose an image to upload.");
    }
    if (!generationReady()) throw new HttpError(503, "Image description is unavailable. You can explore the sample previews.", "GENERATION_NOT_CONFIGURED");
    await rateLimit(request, identity.userId, "upload");
    const upload = await createImageUpload(`user:${identity.userId}`, type, size, batch);
    return NextResponse.json(upload, { headers: extensionHeaders });
  } catch (error) { return extensionErrorResponse(error); }
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { guestIdentity } from "@/lib/guest";
import { HttpError, readLimitedJson, requireSameOrigin } from "@/lib/http";
import { generationReady } from "@/lib/image-description";
import { createImageUpload } from "@/lib/image-upload";
import { rateLimit } from "@/lib/request-limit";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  try {
    requireSameOrigin(request);
    const { type, size, batch } = await readLimitedJson(request, 1024);
    if (typeof type !== "string" || typeof size !== "number" || typeof batch !== "boolean") {
      throw new HttpError(400, "Choose an image to upload.");
    }
    if (!generationReady()) throw new HttpError(503, "Image description is unavailable. You can explore the sample previews.", "GENERATION_NOT_CONFIGURED");
    const userId = (await auth())?.user?.id;
    if (batch && !userId) throw new HttpError(401, "Sign in with Google to use batch processing.");
    const guestSource = await rateLimit(request, userId, "upload");
    const owner = userId ? `user:${userId}` : `guest:${guestIdentity(request, guestSource).guestId}`;
    const upload = await createImageUpload(owner, type, size, batch);
    return NextResponse.json(upload, { headers });
  } catch (error) {
    const known = error instanceof HttpError;
    return NextResponse.json({ error: known ? error.message : "Image upload is unavailable. Please try again.", code: known ? error.code : undefined },
      { status: known ? error.status : 503, headers });
  }
}

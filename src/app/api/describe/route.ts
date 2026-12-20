import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { HttpError, readLimitedJson, requireSameOrigin } from "@/lib/http";
import { LANGUAGES, validCharacterLimit, taskProblem, type ImageTask } from "@/lib/image-input";
import { deleteUploadedImage, readUploadedImage, verifyImageUpload } from "@/lib/image-upload";
import { normalizeImage } from "@/lib/vision";
import { generateImageDescription, generationReady } from "@/lib/image-description";
import { GUEST_COOKIE, guestIdentity } from "@/lib/guest";
import { rateLimit } from "@/lib/request-limit";
import { BillingError } from "@/lib/billing/errors";
import { generationTrace } from "@/lib/admin/tracking";

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  let guestToken: string | undefined;
  let cleanup: Promise<void> | undefined;
  let response: NextResponse;
  const trace = generationTrace();
  let started = false;
  try {
    requireSameOrigin(request);
    const session = await auth();
    const userId = session?.user?.id;
    const guestSource = await rateLimit(request, userId);
    if (!generationReady()) throw new HttpError(503, "Image description is unavailable. You can explore the sample previews.", "GENERATION_NOT_CONFIGURED");
    const guest = userId ? undefined : guestIdentity(request, guestSource);
    guestToken = guest?.token;
    await trace.start();
    started = true;
    await trace.identify(userId, guest?.guestId);
    const { language, batch, uploadToken, task, question, maxCharacters } = await readLimitedJson(request, 4096);
    if (maxCharacters !== undefined && (task !== undefined || !validCharacterLimit(maxCharacters))) {
      throw new HttpError(400, "Invalid description character limit.");
    }
    if (task !== undefined || question !== undefined) {
      const problem = taskProblem(task, question, batch === true);
      if (problem) throw new HttpError(400, problem);
    }
    const options = task === undefined ? undefined : {
      task: task as ImageTask,
      question: typeof question === "string" ? question.trim() : undefined,
    };
    if (typeof language !== "string" || !LANGUAGES.includes(language) || typeof batch !== "boolean") throw new HttpError(400, "Choose a supported language and submit a valid request.");
    if (batch && !userId) throw new HttpError(401, "Sign in with Google to use batch processing.");
    const owner = userId ? `user:${userId}` : `guest:${guest?.guestId}`;
    const upload = verifyImageUpload(uploadToken, owner, batch);
    await trace.input(upload.id, language, batch);
    await trace.event("validation");
    const bytes = await readUploadedImage(upload, request.signal);
    cleanup = deleteUploadedImage(upload.id);
    const image = await normalizeImage(bytes, upload.type);
    const result = await generateImageDescription({ image, language, options, maxCharacters, userId, guestId: guest?.guestId, guestSource, requestId: upload.id, batch, signal: request.signal, onStage: trace.event });
    await trace.finish();
    response = NextResponse.json(result);
  } catch (error) {
    const known = error instanceof HttpError || error instanceof BillingError;
    if (started) await trace.finish(error);
    response = NextResponse.json({ error: known ? error.message : "Image description failed. Please try again.", code: known ? error.code : undefined, requestId: trace.id }, { status: known ? error.status : 503 });
  }
  await cleanup;
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Request-Id", trace.id);
  if (guestToken) response.cookies.set(GUEST_COOKIE, guestToken, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 365 * 86400 });
  return response;
}

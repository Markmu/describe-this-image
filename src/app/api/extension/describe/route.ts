import { NextRequest, NextResponse } from "next/server";
import { HttpError, readLimitedJson } from "@/lib/http";
import { LANGUAGES, taskProblem, type ImageTask } from "@/lib/image-input";
import { deleteUploadedImage, readUploadedImage, verifyImageUpload } from "@/lib/image-upload";
import { normalizeImage } from "@/lib/vision";
import { generateImageDescription, generationReady } from "@/lib/image-description";
import { rateLimit } from "@/lib/request-limit";
import { BillingError } from "@/lib/billing/errors";
import { generationTrace } from "@/lib/admin/tracking";
import { extensionIdentity, idempotencyKeyProblem, replayReservation } from "@/lib/extension/grants";
import { extensionHeaders } from "@/lib/extension/http";

export const maxDuration = 120;

// Generation for the extension. Billing, moderation, settlement and history are the website's
// services. The client's idempotency key is the reservation's request_id, so a retried request
// replays the stored result instead of charging again.
export async function POST(request: NextRequest) {
  let cleanup: Promise<void> | undefined;
  let response: NextResponse;
  const trace = generationTrace();
  let started = false;
  try {
    const identity = await extensionIdentity(request);
    if (!generationReady()) throw new HttpError(503, "Image description is unavailable. You can explore the sample previews.", "GENERATION_NOT_CONFIGURED");
    await rateLimit(request, identity.userId);
    const { uploadToken, language, batch, task, question, idempotencyKey } = await readLimitedJson(request, 4096);
    const keyProblem = idempotencyKeyProblem(idempotencyKey);
    if (keyProblem) throw new HttpError(400, keyProblem, "INVALID_IDEMPOTENCY_KEY");
    if (task !== undefined || question !== undefined) {
      const problem = taskProblem(task, question, batch === true);
      if (problem) throw new HttpError(400, problem);
    }
    const options = task === undefined ? undefined : {
      task: task as ImageTask,
      question: typeof question === "string" ? question.trim() : undefined,
    };
    if (typeof language !== "string" || !LANGUAGES.includes(language) || typeof batch !== "boolean") throw new HttpError(400, "Choose a supported language and submit a valid request.");
    const replay = await replayReservation(identity.userId, idempotencyKey as string);
    if (replay) return NextResponse.json(replay, { headers: { ...extensionHeaders, "X-Request-Id": trace.id } });
    await trace.start();
    started = true;
    await trace.identify(identity.userId);
    await trace.input(idempotencyKey as string, language, batch);
    const upload = verifyImageUpload(uploadToken, `user:${identity.userId}`, batch);
    await trace.event("validation");
    const bytes = await readUploadedImage(upload, request.signal);
    cleanup = deleteUploadedImage(upload.id);
    const image = await normalizeImage(bytes, upload.type);
    const result = await generateImageDescription({ image, language, options, userId: identity.userId, requestId: idempotencyKey as string, batch, signal: request.signal, onStage: trace.event });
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
  return response;
}

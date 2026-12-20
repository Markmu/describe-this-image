import { trackToolEvent } from "./tool-events";
import { IMAGE_SIZE_ERROR, LANGUAGES, MAX_IMAGE_BYTES, publicImageUrl, taskProblem, validateImageFile, type ImageOutputs, type ImageTaskOptions } from "./image-input";

export class ImageRequestError extends Error {
  constructor(message: string, public code?: string, public requestId?: string) { super(requestId ? `${message} Reference: ${requestId}` : message); }
}

export async function remoteImage(input: string, signal?: AbortSignal): Promise<File> {
  const url = publicImageUrl(input);
  let response: Response;
  try {
    const timeout = AbortSignal.timeout(15000);
    response = await fetch(url, { credentials: "omit", redirect: "error", mode: "cors", referrerPolicy: "no-referrer", signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  } catch { throw new Error("This website does not allow image imports. Download the image and upload it here."); }
  if (!response.ok || !response.body) throw new Error("This image could not be loaded. Upload the file instead.");
  const reader = response.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) { await reader.cancel(); throw new Error(IMAGE_SIZE_ERROR); }
      parts.push(new Uint8Array(value));
    }
  } finally { reader.releaseLock(); }
  const file = new File(parts, "linked-image", { type: response.headers.get("content-type")?.split(";")[0] || "" });
  const error = validateImageFile(file);
  if (error) throw new Error(error);
  return file;
}

async function postJson(path: string, body: Record<string, unknown>, signal: AbortSignal) {
  const response = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ImageRequestError(data.error || "Generation failed. Please try again.", data.code ?? (path === "/api/describe" && response.status === 503 ? "GENERATION_UNAVAILABLE" : undefined), typeof data.requestId === "string" ? data.requestId : undefined);
  return data;
}

async function submitImage(...args: Parameters<typeof uploadAndGenerate>) {
  const [, , batch, , options] = args;
  const action = options?.task ?? (batch ? "batch" : "description");
  trackToolEvent("image_request", action);
  try {
    const result = await uploadAndGenerate(...args);
    trackToolEvent("image_success", action);
    return result;
  } catch (error) {
    trackToolEvent("image_failure", action);
    throw error;
  }
}

async function uploadAndGenerate(file: File, language: string, batch: boolean, signal?: AbortSignal, options?: ImageTaskOptions, maxCharacters?: number) {
  const problem = validateImageFile(file);
  if (problem) throw new ImageRequestError(problem);
  const uploadTimeout = AbortSignal.timeout(90_000);
  const uploadSignal = signal ? AbortSignal.any([signal, uploadTimeout]) : uploadTimeout;
  const { url, headers, uploadToken } = await postJson("/api/describe/upload", { type: file.type, size: file.size, batch }, uploadSignal);
  if (typeof url !== "string" || typeof uploadToken !== "string" || !headers) throw new ImageRequestError("The image upload is unavailable.");
  try {
    const response = await fetch(url, { method: "PUT", headers, body: file, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal: uploadSignal });
    if (!response.ok) throw new Error("Upload rejected");
  } catch {
    throw new ImageRequestError("Image upload failed. Please try again.", "IMAGE_UPLOAD_FAILED");
  }
  const generationTimeout = AbortSignal.timeout(125_000);
  return postJson("/api/describe", { uploadToken, language, batch, maxCharacters, task: options?.task, question: options?.question }, signal ? AbortSignal.any([signal, generationTimeout]) : generationTimeout);
}

export async function generateImageTask(file: File, options: ImageTaskOptions, signal?: AbortSignal): Promise<{ text: string; language: string; remaining: number }> {
  const language = options.language ?? "English";
  const error = taskProblem(options.task, options.question, false);
  if (error) throw new ImageRequestError(error);
  if (!LANGUAGES.includes(language)) throw new ImageRequestError("Choose a supported language.");
  const data = await submitImage(file, language, false, signal, options);
  if (typeof data.text !== "string" || !data.text.trim() || typeof data.language !== "string" || !Number.isFinite(data.remaining)) {
    throw new ImageRequestError("The response was incomplete. Please try again.");
  }
  return data;
}

export async function generateDescription(file: File, language: string, batch = false, signal?: AbortSignal, maxCharacters?: number): Promise<{ outputs: ImageOutputs; language: string; remaining: number }> {
  const data = await submitImage(file, language, batch, signal, undefined, maxCharacters);
  if (!data.outputs || ["detailed", "short", "alt", "social"].some(key => typeof data.outputs[key] !== "string")) throw new Error("The response was incomplete. Please try again.");
  return data;
}

export function generationFailure(error: unknown, translate: (key:string)=>string) {
  if (!(error instanceof ImageRequestError)) return;
  const reference = error.requestId ? " · " + error.requestId : "";
  if (error.code === "MODERATION_UNAVAILABLE") return translate("Image safety checks are temporarily unavailable. Please try again later.") + reference;
  if (error.code === "GENERATION_NOT_CONFIGURED" || error.code === "GENERATION_UNAVAILABLE")
    return translate("Image generation is temporarily unavailable. Please try again later.") + reference;
}

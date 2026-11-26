import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { AwsClient } from "aws4fetch";
import { HttpError } from "./http";
import { MAX_IMAGE_BYTES, validateImageFile } from "./image-input";
import { identitySecret } from "./request-source";

const PUT_TTL_SECONDS = 120;
const TICKET_TTL_SECONDS = 300;
type ImageUpload = { id: string; type: string; size: number };

function configuration() {
  const { R2_ACCOUNT_ID: accountId, R2_BUCKET_NAME: bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!accountId || !/^[a-f0-9]{32}$/.test(accountId) || !bucket || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) || !accessKeyId || !secretAccessKey) return;
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

export function imageStorageReady() {
  return Boolean(configuration());
}

function storageUnavailable() {
  return new HttpError(503, "Image storage is unavailable. Please try again.", "IMAGE_STORAGE_UNAVAILABLE");
}

function objectStorage(id: string) {
  const settings = configuration();
  if (!settings) throw storageUnavailable();
  const { accountId, bucket, accessKeyId, secretAccessKey } = settings;
  const url = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/image-uploads/${id}`);
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
  return { url, client };
}

function signature(ticket: string, owner: string, batch: boolean) {
  return createHmac("sha256", identitySecret()).update(JSON.stringify(["r2-image-upload", owner, batch, ticket])).digest();
}

export async function createImageUpload(owner: string, type: string, size: number, batch: boolean) {
  if (!Number.isSafeInteger(size) || size <= 0) throw new HttpError(400, "Choose a non-empty image.");
  const problem = validateImageFile({ type, size });
  if (problem) throw new HttpError(size > MAX_IMAGE_BYTES ? 413 : 400, problem);

  const id = randomUUID();
  const { url, client } = objectStorage(id);
  url.searchParams.set("X-Amz-Expires", String(PUT_TTL_SECONDS));
  const headers = { "Content-Type": type, "If-None-Match": "*" };
  // The browser supplies Content-Length for the File body. Bind it in the signature to cap storage writes.
  const signed = await client.sign(url, {
    method: "PUT", headers: { ...headers, "Content-Length": String(size) },
    aws: { signQuery: true, allHeaders: true },
  });
  const expires = Math.floor(Date.now() / 1000) + TICKET_TTL_SECONDS;
  const ticket = `${id}.${type}.${size}.${expires}`;
  return { url: signed.url, headers, uploadToken: `${ticket}.${signature(ticket, owner, batch).toString("hex")}` };
}

export function verifyImageUpload(token: unknown, owner: string, batch: boolean): ImageUpload {
  const match = typeof token === "string" && /^([a-f0-9-]{36})\.(image\/(?:jpeg|png|webp|gif))\.([1-9]\d{0,7})\.(\d{10})\.([a-f0-9]{64})$/.exec(token);
  if (!match) throw new HttpError(400, "Upload an image before generating a description.", "IMAGE_UPLOAD_REQUIRED");
  const [, id, type, length, expires, signed] = match;
  const size = Number(length);
  if (size > MAX_IMAGE_BYTES || !timingSafeEqual(signature(`${id}.${type}.${length}.${expires}`, owner, batch), Buffer.from(signed, "hex"))) {
    throw new HttpError(403, "This image upload is invalid. Upload the image again.", "INVALID_IMAGE_UPLOAD");
  }
  if (Number(expires) <= Math.floor(Date.now() / 1000)) {
    throw new HttpError(410, "This image upload expired. Upload the image again.", "IMAGE_UPLOAD_EXPIRED");
  }
  return { id, type, size };
}

export async function readUploadedImage(upload: ImageUpload, signal: AbortSignal) {
  const { url, client } = objectStorage(upload.id);
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  try {
    const request = await client.sign(url, { signal: timeout, redirect: "error", cache: "no-store" });
    const response = await fetch(request);
    if (response.status === 404) {
      await response.body?.cancel();
      throw new HttpError(410, "This image upload could not be found. Upload the image again.", "IMAGE_UPLOAD_EXPIRED");
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw storageUnavailable();
    }
    if (!response.body || response.headers.get("content-type") !== upload.type ||
      Number(response.headers.get("content-length")) !== upload.size || response.headers.has("content-encoding")) {
      await response.body?.cancel();
      throw new HttpError(400, "The uploaded file does not match the selected image.", "INVALID_IMAGE_UPLOAD");
    }
    const bytes = Buffer.alloc(upload.size);
    let offset = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (offset + value.length > bytes.length) {
          await reader.cancel();
          throw new HttpError(400, "The uploaded file does not match the selected image.", "INVALID_IMAGE_UPLOAD");
        }
        bytes.set(value, offset);
        offset += value.length;
      }
    } finally { reader.releaseLock(); }
    if (offset !== bytes.length) throw new HttpError(400, "The uploaded file does not match the selected image.", "INVALID_IMAGE_UPLOAD");
    return bytes;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw storageUnavailable();
  }
}

export async function deleteUploadedImage(id: string) {
  try {
    const { url, client } = objectStorage(id);
    const request = await client.sign(url, { method: "DELETE", redirect: "error", signal: AbortSignal.timeout(5000) });
    const response = await fetch(request);
    await response.body?.cancel();
    if (!response.ok && response.status !== 404) throw storageUnavailable();
  } catch {
    console.error("IMAGE_UPLOAD_CLEANUP_FAILED", id);
  }
}

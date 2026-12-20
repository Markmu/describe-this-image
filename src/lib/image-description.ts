import { completeUsage, refundUsage, reserveUsage } from "./billing/usage";
import { assertImageAllowed, moderationReady } from "./moderation";
import { describeImage, visionReady } from "./vision";
import { imageStorageReady } from "./image-upload";
import type { GenerationStage } from "./admin/tracking";
import type { ImageTaskOptions } from "./image-input";

const services = { reserveUsage, completeUsage, refundUsage, assertImageAllowed, describeImage };
type DescriptionRequest = Parameters<typeof reserveUsage>[0] & {
  image: Parameters<typeof describeImage>[0];
  language: string;
  options?: ImageTaskOptions;
  maxCharacters?: number;
  signal?: AbortSignal;
  onStage?: (stage: GenerationStage, reservationId?: string) => Promise<void>;
};

export function generationReady() {
  return visionReady() && moderationReady() && imageStorageReady();
}

export async function generateImageDescription(input: DescriptionRequest, dependencies = services) {
  await input.onStage?.("reservation");
  const usage = await dependencies.reserveUsage({ userId: input.userId, guestId: input.guestId, guestSource: input.guestSource, requestId: input.requestId, batch: input.batch });
  try {
    await input.onStage?.("moderation", usage.reservationId);
    await dependencies.assertImageAllowed(input.image, usage.reservationId, { signal: input.signal });
    await input.onStage?.("moderation_passed");
    await input.onStage?.("generation");
    const outputs = await dependencies.describeImage(input.image, input.language, undefined, input.options, input.signal, input.maxCharacters);
    input.signal?.throwIfAborted();
    const language = input.options?.task === "ocr" ? "Original" : input.language;
    await input.onStage?.("settlement");
    await dependencies.completeUsage(usage.reservationId, { language, outputs });
    if (input.options) return { text: outputs.detailed, language, remaining: usage.remaining };
    return { outputs, language, remaining: usage.remaining };
  } catch (error) {
    try { await dependencies.refundUsage(usage.reservationId); await input.onStage?.("refunded"); }
    catch { console.error("USAGE_REFUND_PENDING", usage.reservationId); await input.onStage?.("refund_pending"); }
    throw error;
  }
}

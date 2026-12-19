import { CREDITS_PER_IMAGE } from "./plans";

export type Usage = { remaining: number; generationAvailable: boolean; canBatch: boolean };

export async function readUsage(signal: AbortSignal): Promise<Usage | null> {
  try {
    const response = await fetch("/api/usage", {
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (
      !Number.isSafeInteger(data?.remaining) ||
      data.remaining < 0 ||
      typeof data.generationAvailable !== "boolean" ||
      typeof data.canBatch !== "boolean"
    )
      return null;
    return data;
  } catch {
    return null;
  }
}

export function canGenerate(usage: Usage | null, batch = false) {
  return (
    !!usage && usage.generationAvailable && usage.remaining >= CREDITS_PER_IMAGE && (!batch || usage.canBatch)
  );
}

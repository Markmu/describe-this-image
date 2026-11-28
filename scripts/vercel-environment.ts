import { hasAuthConfiguration } from "../src/auth.configuration";
import { billingEnabled } from "../src/lib/billing/configuration";
import { generationReady } from "../src/lib/image-description";

export type DeploymentTarget = "production" | "preview";

function httpsOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port && url.pathname === "/" && !url.search && !url.hash ? url.origin : null;
  } catch {
    return null;
  }
}

export function verifyVercelEnvironment(): DeploymentTarget {
  const target = process.env.VERCEL_ENV;
  if (process.env.VERCEL !== "1" || (target !== "production" && target !== "preview")) {
    throw new Error("Enable Vercel system environment variables and select Production or Preview.");
  }
  const authOrigin = httpsOrigin(process.env.AUTH_URL);
  const publicOrigin = httpsOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (!authOrigin || authOrigin !== publicOrigin) {
    throw new Error("Set AUTH_URL and NEXT_PUBLIC_APP_URL to the same HTTPS origin for this environment.");
  }
  if (target === "preview") {
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const productionOrigin = host ? httpsOrigin("https://" + host) : null;
    if (!productionOrigin || [productionOrigin, "https://describethisimage.com", "https://www.describethisimage.com"].includes(authOrigin)) {
      throw new Error("Set Preview URLs to a separate Preview origin and expose VERCEL_PROJECT_PRODUCTION_URL.");
    }
  }
  if (!hasAuthConfiguration()) throw new Error("Set AUTH_SECRET and Google OAuth credentials for this environment.");
  if (!generationReady()) throw new Error("Set R2, SeeAPI and Gemini configuration for this environment.");

  const expectedMode = target === "production" ? "live" : "test";
  const names = ["CREEM_API_KEY", "CREEM_WEBHOOK_SECRET", "CREEM_PRODUCT_STARTER", "CREEM_PRODUCT_PRO_MONTH", "CREEM_PRODUCT_PRO_YEAR"];
  const sandboxKey = Boolean(process.env.CREEM_API_KEY?.trim().startsWith("creem_test_"));
  const requiresCreem = target === "preview" || billingEnabled();
  if (process.env.CREEM_ENVIRONMENT !== expectedMode ||
    (requiresCreem && (names.some(name => !process.env[name]?.trim()) || sandboxKey !== (expectedMode === "test")))) {
    throw new Error("Set Creem live credentials in Production and Creem sandbox credentials in Preview.");
  }
  if (target === "production" && (process.env.CRON_SECRET?.trim().length ?? 0) < 32) {
    throw new Error("Set a Production CRON_SECRET of at least 32 characters.");
  }
  return target;
}

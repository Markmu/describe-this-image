import { SAMPLE_IMAGES } from "../../data/samples";
import { translations, type Translation } from "./routes";
import type { AccountCopy } from "../account/text";
import { notFound } from "next/navigation";

export function accountLanguage(lang: string) {
  const code = translations.find((code) => code === lang);
  if (!code) notFound();
  return code;
}
export async function accountCopy(lang: Translation): Promise<AccountCopy> {
  const strings = (await import(`./account/${lang}.json`)).default;
  return { lang, strings };
}

// Keep private-page copy out of public layout payloads.
export async function publicCopy(lang: Translation): Promise<AccountCopy> {
  const { strings } = await accountCopy(lang);
  const keys = [
    "Couldn’t check your credits. We’ll check again before uploading.",
    "Image generation is temporarily unavailable. Please try again later.",
    "Checking…",
    "Image safety checks are temporarily unavailable. Please try again later.",
    "Retry",

    "Description history",
    "Plans and credits",
    "Manage billing",
    "Sign out",
    "Signing out…",
    "Account options",
    "Plans and billing",
    "Your account",
    "Loading account…",
    "Sign in with Google",
    "Sign out failed. Please try again.",
    "Google login is unavailable. Please try again later.",
    "Google login is not configured. Please contact the site owner.",
    "Failed to initiate Creem checkout",
    "Checkout error occurred",
    "Connecting to Creem...",
    "Output language",
    "Original",
    ...SAMPLE_IMAGES.filter((s) => s.id !== "landscape").flatMap((s) => Object.values(s.outputs)),
  ];
  return { lang, strings: Object.fromEntries(keys.map((key) => [key, strings[key]])) };
}

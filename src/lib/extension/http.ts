import { NextResponse } from "next/server";
import { BillingError } from "../billing/errors";
import { HttpError } from "../http";

/** Uniform JSON error for the extension API; unknown failures never leak details. */
export function extensionErrorResponse(error: unknown) {
  const known = error instanceof HttpError || error instanceof BillingError;
  return NextResponse.json({
    error: known ? error.message : "The extension service is unavailable. Please try again.",
    code: known ? error.code : "EXTENSION_UNAVAILABLE",
  }, { status: known ? error.status : 503, headers: { "Cache-Control": "no-store" } });
}

export const extensionHeaders = { "Cache-Control": "no-store", Pragma: "no-cache" } as const;

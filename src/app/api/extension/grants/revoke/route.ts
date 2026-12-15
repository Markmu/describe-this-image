import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { HttpError, readLimitedJson, requireSameOrigin } from "@/lib/http";
import { BillingError } from "@/lib/billing/errors";
import { revokeExtensionGrant } from "@/lib/extension/grants";

// Website (session cookie) side: revoke an extension sign-in from the account page.
export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  try {
    requireSameOrigin(request);
    const userId = (await auth())?.user?.id;
    if (!userId) throw new HttpError(401, "Sign in to manage extension sign-ins.", "LOGIN_REQUIRED");
    const { id } = await readLimitedJson(request, 1024);
    if (typeof id !== "string") throw new HttpError(400, "Choose an extension sign-in to revoke.");
    await revokeExtensionGrant(id, userId);
    return NextResponse.json({ revoked: true }, { headers });
  } catch (error) {
    const known = error instanceof HttpError || error instanceof BillingError;
    return NextResponse.json({ error: known ? error.message : "Revocation failed. Please try again.", code: known ? error.code : undefined },
      { status: known ? error.status : 503, headers });
  }
}

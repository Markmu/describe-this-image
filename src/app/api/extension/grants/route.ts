import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { HttpError, readLimitedJson, requireSameOrigin } from "@/lib/http";
import { BillingError } from "@/lib/billing/errors";
import { rateLimit } from "@/lib/request-limit";
import { createExtensionGrant, listExtensionGrants } from "@/lib/extension/grants";

const headers = { "Cache-Control": "no-store" };
function respond(error: unknown) {
  const known = error instanceof HttpError || error instanceof BillingError;
  return NextResponse.json({ error: known ? error.message : "Authorization is unavailable. Please try again.", code: known ? error.code : undefined },
    { status: known ? error.status : 503, headers });
}

// Website (session cookie) side: the signed-in user creates a grant for an extension install.
export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request);
    const userId = (await auth())?.user?.id;
    if (!userId) throw new HttpError(401, "Sign in to authorize the extension.", "LOGIN_REQUIRED");
    await rateLimit(request, userId, "usage");
    const { client_id, label } = await readLimitedJson(request, 1024);
    if (client_id !== undefined && client_id !== null && typeof client_id !== "string") throw new HttpError(400, "Unknown extension client.");
    if (label !== undefined && label !== null && typeof label !== "string") throw new HttpError(400, "Invalid label.");
    const grant = await createExtensionGrant(userId, client_id ?? null, typeof label === "string" ? label : null);
    return NextResponse.json(grant, { headers });
  } catch (error) { return respond(error); }
}

export async function GET() {
  try {
    const userId = (await auth())?.user?.id;
    if (!userId) throw new HttpError(401, "Sign in to view extension sign-ins.", "LOGIN_REQUIRED");
    return NextResponse.json({ grants: await listExtensionGrants(userId) }, { headers });
  } catch (error) { return respond(error); }
}

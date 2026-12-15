import { NextRequest, NextResponse } from "next/server";
import { extensionIdentity, revokeExtensionGrant } from "@/lib/extension/grants";
import { extensionErrorResponse, extensionHeaders } from "@/lib/extension/http";

// Logout: revokes the grant so the refresh token and every access token issued for it stop working.
export async function POST(request: NextRequest) {
  try {
    const identity = await extensionIdentity(request);
    await revokeExtensionGrant(identity.grantId, identity.userId);
    return NextResponse.json({ revoked: true }, { headers: extensionHeaders });
  } catch (error) { return extensionErrorResponse(error); }
}

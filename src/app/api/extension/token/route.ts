import { NextRequest, NextResponse } from "next/server";
import { HttpError, readLimitedJson } from "@/lib/http";
import { extensionClientId, exchangeExtensionCode, refreshExtensionGrant, extensionAccount } from "@/lib/extension/grants";
import { extensionErrorResponse, extensionHeaders } from "@/lib/extension/http";

// Exchanges the one-time code from /extension/authorize, or refreshes an expiring access token.
// Never reads cookies: the caller is the extension, identified by its Origin and the code or token.
export async function POST(request: NextRequest) {
  try {
    const clientId = extensionClientId(request);
    const body = await readLimitedJson(request, 4096);
    let issued: { accessToken: string; refreshToken: string; expiresIn: number; userId: string };
    if (body.grant_type === "authorization_code") issued = await exchangeExtensionCode(body.code, clientId);
    else if (body.grant_type === "refresh_token") issued = await refreshExtensionGrant(body.refresh_token, clientId);
    else throw new HttpError(400, "Choose a supported grant type.", "UNSUPPORTED_GRANT_TYPE");
    const account = await extensionAccount(issued.userId);
    return NextResponse.json({
      access_token: issued.accessToken, refresh_token: issued.refreshToken, expires_in: issued.expiresIn, token_type: "Bearer", ...account,
    }, { headers: extensionHeaders });
  } catch (error) { return extensionErrorResponse(error); }
}

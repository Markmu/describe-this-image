import { NextRequest, NextResponse } from "next/server";
import { extensionIdentity, extensionAccount } from "@/lib/extension/grants";
import { rateLimit } from "@/lib/request-limit";
import { extensionErrorResponse, extensionHeaders } from "@/lib/extension/http";

// Balance, Pro status and limits shown in the side panel header.
export async function POST(request: NextRequest) {
  try {
    const identity = await extensionIdentity(request);
    await rateLimit(request, identity.userId, "usage");
    return NextResponse.json(await extensionAccount(identity.userId), { headers: extensionHeaders });
  } catch (error) { return extensionErrorResponse(error); }
}

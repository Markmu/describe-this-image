import { NextRequest, NextResponse } from "next/server";
import { readLimitedJson } from "@/lib/http";
import { extensionIdentity, estimateExtension } from "@/lib/extension/grants";
import { rateLimit } from "@/lib/request-limit";
import { extensionErrorResponse, extensionHeaders } from "@/lib/extension/http";

// Estimated charge before generation; the server owns the price and answers from the account's balance.
export async function POST(request: NextRequest) {
  try {
    const identity = await extensionIdentity(request);
    await rateLimit(request, identity.userId, "usage");
    const { count, batch } = await readLimitedJson(request, 1024);
    return NextResponse.json(await estimateExtension(identity.userId, count, batch), { headers: extensionHeaders });
  } catch (error) { return extensionErrorResponse(error); }
}

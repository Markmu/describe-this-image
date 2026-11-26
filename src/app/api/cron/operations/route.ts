import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { beginRecoveryTask, runOperationalMaintenance } from "@/lib/admin/recovery";

export const maxDuration = 90;
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

function authFailure(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret ?? ""}`;
  if (!secret || secret.length < 32) return Response.json({ error: "Scheduler authentication is not configured." }, { status: 503, headers });
  if (Buffer.byteLength(provided) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
    return Response.json({ error: "Scheduler authentication is required." }, { status: 401, headers });
  }
}

function unavailable() {
  return Response.json({ error: "Operational task failed. Review task records." }, { status: 503, headers });
}

export async function GET(request: Request) {
  const failure = authFailure(request);
  if (failure) return failure;
  try {
    return Response.json(await runOperationalMaintenance(), { headers });
  } catch { return unavailable(); }
}

export async function POST(request: Request) {
  const failure = authFailure(request);
  if (failure) return failure;
  try {
    const id = await beginRecoveryTask();
    after(async () => {
      try { await runOperationalMaintenance(id); }
      catch { console.error("OPERATIONS_CRON_FAILED", id); }
    });
    return Response.json({ accepted: true, id }, { status: 202, headers });
  } catch { return unavailable(); }
}

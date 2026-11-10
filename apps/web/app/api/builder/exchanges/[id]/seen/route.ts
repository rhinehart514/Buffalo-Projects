import { recordRequest } from "@/exchanges/http";
import { markSeen } from "@/exchanges/store";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/builder/exchanges/:id/seen: the owner has read what came back. */
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return recordRequest(request, async (uid) => {
    await markSeen(uid, (await params).id);
    return buildJson({ ok: true });
  });
}

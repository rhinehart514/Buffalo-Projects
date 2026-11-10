import { ownerMoveSchema } from "@/exchanges/contracts";
import { recordRequest } from "@/exchanges/http";
import { ownerMove } from "@/exchanges/store";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/builder/exchanges/:id/moves: the owner makes or records one move. */
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return recordRequest(request, async (uid) => {
    const [{ id }, input] = await Promise.all([
      params,
      readBuildBody(request, ownerMoveSchema),
    ]);
    return buildJson({ exchange: await ownerMove(uid, id, input) });
  });
}

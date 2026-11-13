import { connectionsRequest } from "@/connections/http";
import { runConnection } from "@/connections/read";
import { readConnection } from "@/connections/store";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/** POST /api/builder/connections/[id]/read: read it now and post the Results. */
export function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return connectionsRequest(request, async (uid) => {
    const { id } = await context.params;
    const outcome = await runConnection(uid, id);
    return buildJson({
      outcome: outcome.ok
        ? { ok: true, count: outcome.count, notes: outcome.notes }
        : { ok: false, why: outcome.why },
      connection: await readConnection(uid, id),
    });
  });
}

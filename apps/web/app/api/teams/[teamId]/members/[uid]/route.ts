import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { removeMember } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string; uid: string }>;
}

/** DELETE /api/teams/[teamId]/members/[uid]: leave, or (owner) remove someone. */
export function DELETE(request: Request, { params }: Context) {
  return recordRequest(request, async (actor) => {
    const { teamId, uid } = await params;
    await removeMember(teamId, actor, uid);
    return buildJson({ removed: uid });
  });
}

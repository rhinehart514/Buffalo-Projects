import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { memberChangeInputSchema } from "@/teams/contracts";
import { removeMember, transferOwnership } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string; uid: string }>;
}

/** PATCH /api/teams/[teamId]/members/[uid]: { role: "owner" } hands them the team. Owner only. */
export function PATCH(request: Request, { params }: Context) {
  return recordRequest(request, async (actor) => {
    const { teamId, uid } = await params;
    await readBuildBody(request, memberChangeInputSchema);
    await transferOwnership(teamId, actor, uid);
    return buildJson({ owner: uid });
  });
}

/** DELETE /api/teams/[teamId]/members/[uid]: leave, or (owner) remove someone. */
export function DELETE(request: Request, { params }: Context) {
  return recordRequest(request, async (actor) => {
    const { teamId, uid } = await params;
    await removeMember(teamId, actor, uid);
    return buildJson({ removed: uid });
  });
}

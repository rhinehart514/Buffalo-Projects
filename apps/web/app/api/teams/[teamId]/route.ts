import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { updateTeamInputSchema } from "@/teams/contracts";
import { deleteTeam, updateTeam } from "@/teams/store";
import { teamView } from "@/teams/view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** GET /api/teams/[teamId]: the team, its people and its agent's rules. */
export function GET(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    return buildJson(await teamView(teamId, uid));
  });
}

/** PATCH /api/teams/[teamId]: rename, or change what the agent may do. Owner only. */
export function PATCH(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    const input = await readBuildBody(request, updateTeamInputSchema);
    return buildJson({ team: await updateTeam(teamId, uid, input) });
  });
}

/** DELETE /api/teams/[teamId]: end the team for everyone. Owner only. */
export function DELETE(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    await deleteTeam(teamId, uid);
    return buildJson({ deleted: teamId });
  });
}

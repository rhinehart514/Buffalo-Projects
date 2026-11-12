import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { teamProjects } from "@/teams/view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** GET /api/teams/[teamId]/projects: everything the team can see, with results and hand-offs. */
export function GET(request: Request, { params }: Context) {
  return recordRequest(request, async (uid) => {
    const { teamId } = await params;
    return buildJson({ ...(await teamProjects(teamId, uid)), viewer: uid });
  });
}

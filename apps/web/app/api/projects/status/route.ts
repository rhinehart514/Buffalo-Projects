import { buildJson, projectModelRequest } from "@/projectModel/http";
import { projectStatusService } from "@/projectStatus/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/status
 *
 * Status for every Project the caller is a member of, ordered by what waits
 * on them. Signed-in session or `bp_` API key.
 */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const service = await projectStatusService();
    return buildJson(await service.readTeamStatus(actorId));
  });
}

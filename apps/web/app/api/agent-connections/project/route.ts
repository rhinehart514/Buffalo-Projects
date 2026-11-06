import { delegation } from "@/agentDelegation/service";
import { buildJson } from "@/lib/http/response";
import { projectFromQuery, projectModelRequest } from "@/projectModel/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/agent-connections/project?projectId=… — agents this Project's owners have connected. */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const reference = await projectFromQuery(request, actorId);
    return buildJson({
      connections: await (
        await delegation()
      ).listProjectConnections(actorId, reference),
    });
  });
}

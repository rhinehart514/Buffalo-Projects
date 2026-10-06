import { requestAgentTaskSchema } from "@/agentDelegation/contracts";
import { delegation } from "@/agentDelegation/service";
import {
  buildJson,
  projectFromQuery,
  projectModelRequest,
  readBuildBody,
} from "@/projectModel/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/agent-tasks?projectId=… */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const reference = await projectFromQuery(request, actorId);
    return buildJson({
      tasks: await (await delegation()).listAgentTasks(actorId, reference),
    });
  });
}

/** POST /api/agent-tasks { project, moveId, connectionOwnerId, connectionId, repo, note? } */
export function POST(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, requestAgentTaskSchema);
    return buildJson({
      task: await (await delegation()).requestAgentTask(actorId, body),
    });
  });
}

import { decideAgentTaskSchema } from "@/agentDelegation/contracts";
import { delegation } from "@/agentDelegation/service";
import {
  buildJson,
  projectModelRequest,
  readBuildBody,
} from "@/projectModel/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/agent-tasks/decide { project, taskId, expectedRevision, decision, … } */
export function POST(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, decideAgentTaskSchema);
    return buildJson({
      task: await (await delegation()).decideAgentTask(actorId, body),
    });
  });
}

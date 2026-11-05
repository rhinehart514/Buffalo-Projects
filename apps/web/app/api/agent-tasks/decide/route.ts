import { decideAgentTaskSchema } from "@buffalo/schema";

import { delegation } from "@/agentDelegation/service";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectModelRequest } from "@/projectModel/http";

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

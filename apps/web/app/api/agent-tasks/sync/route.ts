import { z } from "zod";

import { delegation } from "@/agentDelegation/service";
import { projectReferenceSchema, recordIdSchema } from "@/building/contracts";
import {
  buildJson,
  projectModelRequest,
  readBuildBody,
} from "@/projectModel/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const syncSchema = z
  .object({ project: projectReferenceSchema, taskId: recordIdSchema })
  .strict();

/** POST /api/agent-tasks/sync { project, taskId } — ask the agent platform how it's going. */
export function POST(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, syncSchema);
    return buildJson({
      task: await (
        await delegation()
      ).syncAgentTask(actorId, body.project, body.taskId),
    });
  });
}

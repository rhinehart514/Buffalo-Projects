import { connectAgentRequestSchema } from "@buffalo/schema";
import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { CLAUDE_ROUTINE_PROMPT } from "@/agentDelegation/core";
import { delegation } from "@/agentDelegation/service";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectModelRequest } from "@/projectModel/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/agent-connections — your connected agents (never their secrets). */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) =>
    buildJson({
      connections: await (await delegation()).listAgentConnections(actorId),
      claudeRoutinePrompt: CLAUDE_ROUTINE_PROMPT,
    }),
  );
}

/** POST /api/agent-connections { label, repos, credential } */
export function POST(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, connectAgentRequestSchema);
    return buildJson({
      connection: await (await delegation()).connectAgent(actorId, body),
    });
  });
}

const revokeSchema = z.object({ connectionId: recordIdSchema }).strict();

/** DELETE /api/agent-connections { connectionId } */
export function DELETE(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, revokeSchema);
    await (await delegation()).revokeAgent(actorId, body.connectionId);
    return buildJson({ ok: true });
  });
}

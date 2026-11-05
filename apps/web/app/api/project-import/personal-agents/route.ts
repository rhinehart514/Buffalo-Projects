import { z } from "zod";

import {
  agentSetupPrompt,
  connectAgentSchema,
} from "@/agentDelegation/repositoryHandoffs";
import {
  connectPersonalAgent,
  listPersonalAgents,
  removePersonalAgent,
  siteUrl,
} from "@/agentDelegation/repositoryTasks";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/project-import/personal-agents: the agents you connected. */
export function GET(request: Request) {
  return projectImportRequest(request, async (uid) =>
    buildJson({ agents: await listPersonalAgents(uid) }),
  );
}

/** POST /api/project-import/personal-agents { agent, webhookUrl? }: connect one, and get the prompt to give it. */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const body = await readBuildBody(request, connectAgentSchema);
    const agent = await connectPersonalAgent(uid, body);
    return buildJson(
      {
        agent,
        setupPrompt: agentSetupPrompt({
          siteUrl: siteUrl(),
          label: agent.label,
        }),
      },
      201,
    );
  });
}

const removeSchema = z.object({ id: z.string().min(1).max(64) });

/** DELETE /api/project-import/personal-agents { id } */
export function DELETE(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const body = await readBuildBody(request, removeSchema);
    await removePersonalAgent(uid, body.id);
    return buildJson({ ok: true });
  });
}

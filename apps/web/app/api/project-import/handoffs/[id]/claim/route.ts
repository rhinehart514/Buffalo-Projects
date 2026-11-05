import { claimSchema } from "@buffalo/schema";

import { claimHandoff } from "@/agentDelegation/repositoryTasks";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/project-import/handoffs/:id/claim { agent }: take it before starting, so two agents don't both do it. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return projectImportRequest(request, async (uid) => {
    const body = await readBuildBody(request, claimSchema);
    return buildJson({ handoff: await claimHandoff(uid, id, body.agent) });
  });
}

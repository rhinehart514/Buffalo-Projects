import { resultSchema } from "@buffalo/schema";

import {
  cancelHandoff,
  finishHandoff,
} from "@/agentDelegation/repositoryTasks";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { callerPoster } from "@/projectImport/poster";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/project-import/handoffs/:id/result { status, summary, url?, checks? }: the agent reports back. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return projectImportRequest(request, async (uid, actor) => {
    const body = await readBuildBody(request, resultSchema);
    const caller = await callerPoster(uid, actor);
    return buildJson({ handoff: await finishHandoff(uid, id, body, caller) });
  });
}

/** DELETE /api/project-import/handoffs/:id/result: the owner calls it off. */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return projectImportRequest(request, async (uid) => {
    await cancelHandoff(uid, id);
    return buildJson({ ok: true });
  });
}

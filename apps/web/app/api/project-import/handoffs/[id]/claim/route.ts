import { claimSchema } from "@/projectImport/handoffs";
import { claimHandoff } from "@/projectImport/handoffStore";
import {
  buildJson,
  projectImportRequest,
  readBuildBody,
} from "@/projectImport/http";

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

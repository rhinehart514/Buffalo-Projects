import { recordIdSchema } from "@/building/contracts";
import { buildJson, projectModelRequest } from "@/projectModel/http";
import { projectStatusService } from "@/projectStatus/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/{projectId}/status
 *
 * One Project's shared status for a member: a signed-in session or a `bp_`
 * API key. Anyone who is not an owner, co-owner or collaborator gets 404.
 */
export function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  return projectModelRequest(request, async (actorId) => {
    const projectId = recordIdSchema.parse((await params).projectId);
    const service = await projectStatusService();
    const status = await service.readProjectStatus(actorId, projectId);
    return status
      ? buildJson({ status })
      : buildJson({ error: "Project not found" }, 404);
  });
}

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { jsonResponse } from "@/lib/http/response";
import { CannotRemove, removeProject } from "@/profile/removeProject";
import { removeDependencies } from "@/profile/removeProjectServer";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * POST /api/builder/projects/[projectId]/remove: remove one of the caller's
 * own Projects with what it put out: its asks are withdrawn and credit
 * requests still waiting are taken back or declined, then it is deleted.
 * Signed in only; a refusal or a failed step leaves the Project in place.
 */
export async function POST(request: Request, context: RouteContext) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const { projectId } = await context.params;
  try {
    await removeProject(projectId, removeDependencies(decoded.uid));
    return jsonResponse({ success: true });
  } catch (error) {
    if (error instanceof CannotRemove) {
      return jsonResponse({ error: error.message }, { status: error.status });
    }
    logger.error("Error removing project:", error);
    return jsonResponse(
      {
        error:
          "Couldn’t finish removing it. The project is still there; try again.",
      },
      { status: 500 },
    );
  }
}

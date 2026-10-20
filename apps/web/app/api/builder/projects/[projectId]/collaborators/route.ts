import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { privateNoStoreJson as noStoreJson } from "@/lib/noStoreJson";
import { enforce } from "@/lib/rateLimit";
import {
  ProjectInviteError,
  removeCollaborator,
} from "@/services/projectInviteService";
import {
  resolveEditableProject,
  resolveReadableProject,
} from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * DELETE /api/builder/projects/[projectId]/collaborators?uid=X
 * Owners and co-owners may remove any collaborator; a collaborator may remove
 * only themselves (leave). Co-owner removal stays on ../co-owners.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }
  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { projectId } = await context.params;
    const targetUid = new URL(request.url).searchParams.get("uid");
    if (!targetUid) {
      return noStoreJson({ error: "uid query parameter is required" }, 400);
    }

    const removingSelf = targetUid === decoded.uid;
    const resolved = removingSelf
      ? await resolveReadableProject(projectId, decoded.uid)
      : await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return noStoreJson({ error: "Project not found" }, 404);
    }

    await removeCollaborator(
      resolved.storageOwnerId,
      projectId,
      decoded.uid,
      targetUid,
    );
    return noStoreJson({ success: true });
  } catch (err) {
    if (err instanceof ProjectInviteError) {
      return noStoreJson({ error: err.message }, err.status);
    }
    logger.error("Error removing collaborator:", err);
    return noStoreJson({ error: "Failed to remove collaborator" }, 500);
  }
}

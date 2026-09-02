import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { removeCoOwner } from "@/services/projectInviteService";
import { resolveEditableProject } from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

function noStoreJson<T>(body: T, status?: number) {
  const init: ResponseInit = {
    headers: { "Cache-Control": "private, no-store" },
  };
  if (status !== undefined) {
    init.status = status;
  }
  return NextResponse.json(body, init);
}

/**
 * DELETE /api/builder/projects/[projectId]/co-owners?uid=X
 * Remove a co-owner. Guarded membership (the authority rule):
 *   - Any owner may remove THEMSELVES (leave). The storage-home builder is not
 *     a co-owner and cannot "leave" — that would be a transfer/delete.
 *   - Removing ANOTHER co-owner is storage-home only.
 *
 * Adding co-owners is done via co_owner invites, not here.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request, { requireBuilder: true });
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const targetUid = url.searchParams.get("uid");
    if (!targetUid) {
      return noStoreJson({ error: "uid query parameter is required" }, 400);
    }

    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return noStoreJson({ error: "Project not found" }, 404);
    }

    const removingSelf = targetUid === decoded.uid;
    if (removingSelf && resolved.isStorageOwner) {
      return noStoreJson(
        { error: "The project owner can't leave their own project." },
        400,
      );
    }
    if (!removingSelf && !resolved.isStorageOwner) {
      return noStoreJson(
        { error: "Only the project owner can remove another co-owner." },
        403,
      );
    }

    await removeCoOwner(
      resolved.storageOwnerId,
      projectId,
      decoded.uid,
      targetUid,
    );
    return noStoreJson({ success: true });
  } catch (err) {
    logger.error("Error removing co-owner:", err);
    return noStoreJson({ error: "Failed to remove co-owner" }, 500);
  }
}

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { removeCoOwner } from "@/services/projectInviteService";
import { resolveEditableProject } from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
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
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const targetUid = url.searchParams.get("uid");
    if (!targetUid) {
      return NextResponse.json(
        { error: "uid query parameter is required" },
        { status: 400 },
      );
    }

    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const removingSelf = targetUid === decoded.uid;
    if (removingSelf && resolved.isStorageOwner) {
      return NextResponse.json(
        { error: "The project owner can't leave their own project." },
        { status: 400 },
      );
    }
    if (!removingSelf && !resolved.isStorageOwner) {
      return NextResponse.json(
        { error: "Only the project owner can remove another co-owner." },
        { status: 403 },
      );
    }

    await removeCoOwner(resolved.storageOwnerId, projectId, targetUid);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error removing co-owner:", err);
    return NextResponse.json(
      { error: "Failed to remove co-owner" },
      { status: 500 },
    );
  }
}

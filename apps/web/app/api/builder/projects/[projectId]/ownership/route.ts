import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import {
  resolveEditableProject,
  getProject,
  setOwnerProjectSettings,
} from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * Update the CALLER's own co-ownership settings on a shared project:
 *   - `contribution`: their credit blurb ("Frontend + design").
 *   - `hidden`: whether the project shows on their own /b/[handle].
 *
 * Authorized for any equal owner (storage home or co-owner). Per the
 * visibility rule, each owner controls only their own page presence — a caller
 * can never change another owner's contribution or visibility here.
 */
export async function PATCH(request: Request, context: RouteContext) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = (await request.json()) as {
      contribution?: unknown;
      hidden?: unknown;
    };

    const settings: { contribution?: string; hidden?: boolean } = {};
    if ("contribution" in body) {
      if (typeof body.contribution !== "string") {
        return NextResponse.json(
          { error: "contribution must be a string" },
          { status: 400 },
        );
      }
      settings.contribution = body.contribution;
    }
    if ("hidden" in body) {
      if (typeof body.hidden !== "boolean") {
        return NextResponse.json(
          { error: "hidden must be a boolean" },
          { status: 400 },
        );
      }
      settings.hidden = body.hidden;
    }

    if (settings.contribution === undefined && settings.hidden === undefined) {
      return NextResponse.json({ project: resolved.project });
    }

    await setOwnerProjectSettings(
      resolved.storageOwnerId,
      projectId,
      decoded.uid,
      settings,
    );
    const updated = await getProject(resolved.storageOwnerId, projectId);
    return NextResponse.json({ project: updated });
  } catch (err) {
    logger.error("Error updating co-ownership settings:", err);
    return NextResponse.json(
      { error: "Failed to update co-ownership settings" },
      { status: 500 },
    );
  }
}

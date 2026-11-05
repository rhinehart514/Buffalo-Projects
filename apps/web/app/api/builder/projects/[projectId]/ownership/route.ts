import { projectSchema } from "@buffalo/schema";
import { z } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { privateNoStoreJson as noStoreJson } from "@/lib/noStoreJson";
import { ProjectLifecycleConflictError } from "@/projects/errors";
import { resolveEditableProject, getProject } from "@/projects/repository";
import { setOwnerProjectSettings } from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const ownershipSettingsSchema = z.object({
  contribution: z.string().optional(),
  hidden: z.boolean().optional(),
});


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
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const { projectId } = await context.params;
    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return noStoreJson({ error: "Project not found" }, 404);
    }

    let parsedBody: unknown;
    try {
      parsedBody = await request.json();
    } catch {
      return noStoreJson({ error: "Invalid JSON body" }, 400);
    }

    const bodyResult = ownershipSettingsSchema.safeParse(parsedBody);
    if (!bodyResult.success) {
      return noStoreJson({ error: "Invalid ownership settings" }, 400);
    }
    const settings = bodyResult.data;

    if (settings.contribution === undefined && settings.hidden === undefined) {
      return noStoreJson({ project: projectSchema.parse(resolved.project) });
    }

    await setOwnerProjectSettings(
      resolved.storageOwnerId,
      projectId,
      decoded.uid,
      settings,
    );
    const updated = await getProject(resolved.storageOwnerId, projectId);
    return noStoreJson({ project: projectSchema.parse(updated) });
  } catch (err) {
    if (err instanceof ProjectLifecycleConflictError) {
      return noStoreJson({ error: err.message }, 409);
    }
    logger.error("Error updating co-ownership settings:", err);
    return noStoreJson(
      { error: "Failed to update co-ownership settings" },
      500,
    );
  }
}

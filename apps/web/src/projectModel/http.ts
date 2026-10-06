import "server-only";

import { z } from "zod";

import {
  projectReferenceSchema,
  recordIdSchema,
  type ProjectReference,
} from "@/building/contracts";
import { buildJson } from "@/building/http";
import { BuildConflict, BuildForbidden, BuildInvalid } from "@/building/store";
import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { resolveReadableProject } from "@/projects/repository";

export { buildJson, readBuildBody } from "@/building/http";

/**
 * Signed-in web sessions and CLI/MCP API keys both reach these routes, because
 * agents call them from the owner's machine.
 */
export async function projectModelRequest(
  request: Request,
  operation: (actorId: string) => Promise<Response>,
): Promise<Response> {
  const limit = await enforceApiRateLimit(request);
  if (!limit.allowed) {
    return limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429);
  }
  const actor =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!actor) {
    return buildJson({ error: "Sign in to continue" }, 401);
  }
  try {
    return await operation(actor.uid);
  } catch (error) {
    if (error instanceof BuildConflict) {
      return buildJson({ error: error.message }, 409);
    }
    if (error instanceof BuildForbidden) {
      return buildJson(
        { error: error.message || "This record is unavailable" },
        403,
      );
    }
    if (error instanceof BuildInvalid || error instanceof z.ZodError) {
      return buildJson(
        {
          error:
            error instanceof BuildInvalid ? error.message : "Invalid request",
        },
        400,
      );
    }
    console.error(
      "[project-model] operation failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return buildJson({ error: "Unable to complete this operation." }, 503);
  }
}

const projectQuerySchema = z.object({
  ownerId: recordIdSchema.optional(),
  projectId: recordIdSchema,
});

/**
 * Reads ?ownerId=&projectId=. A CLI only knows the Project id, so the owner is
 * resolved from the actor's own access when it is missing.
 */
export async function projectFromQuery(
  request: Request,
  actorId: string,
): Promise<ProjectReference> {
  const url = new URL(request.url);
  const query = projectQuerySchema.parse({
    ownerId: url.searchParams.get("ownerId") ?? undefined,
    projectId: url.searchParams.get("projectId") ?? undefined,
  });
  if (query.ownerId) {
    return projectReferenceSchema.parse(query);
  }
  const resolved = await resolveReadableProject(query.projectId, actorId);
  if (!resolved) {
    throw new BuildForbidden("Project is unavailable");
  }
  return { ownerId: resolved.storageOwnerId, projectId: query.projectId };
}

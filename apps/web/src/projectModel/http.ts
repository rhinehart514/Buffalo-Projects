import "server-only";

import {
  projectReferenceSchema,
  recordIdSchema,
  type ProjectReference,
} from "@buffalo/schema";
import { z } from "zod";

import { builderRequest } from "@/lib/http/builderRequest";
import { BuildForbidden } from "@/lib/operationErrors";
import { resolveReadableProject } from "@/projects/repository";

export function projectModelRequest(
  request: Request,
  operation: (actorId: string) => Promise<Response>,
): Promise<Response> {
  return builderRequest(request, operation, {
    credentials: "session-or-key",
    discloseForbidden: true,
    invalidMessage: "Invalid request",
    unavailableMessage: "Unable to complete this operation.",
    logPrefix: "[project-model] operation failed",
  });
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

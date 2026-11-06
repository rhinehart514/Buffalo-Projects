import type { z } from "zod";

import { storedProjectSchema } from "@/domain/projectContract";

export const projectAuthoritySchema = storedProjectSchema
  .pick({
    title: true,
    privacy: true,
    currentAsk: true,
    coOwnerIds: true,
    collaboratorIds: true,
  })
  .extend({
    currentAsk: storedProjectSchema.shape.currentAsk.nullish(),
    coOwnerIds: storedProjectSchema.shape.coOwnerIds.nullish(),
    collaboratorIds: storedProjectSchema.shape.collaboratorIds.nullish(),
  });
export type ProjectAuthority = z.infer<typeof projectAuthoritySchema>;
export function projectRelationship(
  ownerId: string,
  project: Pick<ProjectAuthority, "coOwnerIds" | "collaboratorIds">,
  actorId: string,
): "owner" | "co_owner" | "collaborator" | null {
  if (ownerId === actorId) {
    return "owner";
  }
  if (project.coOwnerIds?.includes(actorId)) {
    return "co_owner";
  }
  return project.collaboratorIds?.includes(actorId) ? "collaborator" : null;
}

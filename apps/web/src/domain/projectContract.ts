import { projectSchema, projectRoleSchema } from "@buffalo/schema";
import { z } from "zod";

/**
 * The canonical Project shape is inferred from `@buffalo/schema`. Firestore's
 * server-side record may additionally carry a link credential; public and
 * authenticated DTOs project through `projectSchema` and omit it.
 */
export const storedProjectSchema = projectSchema.extend({
  shareToken: z.string().optional(),
});
export type Project = z.infer<typeof storedProjectSchema>;

export const projectInviteStatusSchema = z.enum([
  "pending",
  "accepted",
  "declined",
  "expired",
  "revoked",
]);
export type ProjectInviteStatus = z.infer<typeof projectInviteStatusSchema>;

/** Undefined kind preserves inherited collaborator invitations. */
export const projectInviteKindSchema = z.enum(["collaborator", "co_owner"]);
export type ProjectInviteKind = z.infer<typeof projectInviteKindSchema>;

export const projectInviteSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  ownerId: z.string().min(1),
  inviterId: z.string().min(1),
  inviteToken: z.string().min(1).optional(),
  role: projectRoleSchema,
  kind: projectInviteKindSchema.optional(),
  status: projectInviteStatusSchema,
  createdAt: z.date(),
  respondedAt: z.date().optional(),
});
export type ProjectInvite = z.infer<typeof projectInviteSchema>;

export const PROJECT_INVITE_EXPIRY_DAYS = 14;

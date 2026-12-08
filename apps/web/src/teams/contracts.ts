// A team: the people who speak for one Organization. Membership is one
// document per person so an account's memberships leave with the account and
// never take a team with them.

import { z } from "zod";

export const teamRoleSchema = z.enum(["owner", "member"]);
export type TeamRole = z.infer<typeof teamRoleSchema>;

export const teamSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  createdAt: z.string().datetime(),
  /** The one Organization this team speaks for, if any. */
  organizationId: z.string().min(1).nullable().default(null),
});
export type Team = z.infer<typeof teamSchema>;

export const teamMemberSchema = z.object({
  teamId: z.string().min(1),
  uid: z.string().min(1),
  role: teamRoleSchema,
  joinedAt: z.string().datetime(),
});
export type TeamMember = z.infer<typeof teamMemberSchema>;

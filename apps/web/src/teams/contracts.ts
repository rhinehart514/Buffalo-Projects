// A team: a few people running Projects together, from two cofounders to a
// venture studio or an Organization's program (docs/product.md, 12/14).
// Membership is one document per person so an account's memberships leave
// with the account and never take a team with them.

import {
  TEAM_LIMITS,
  teamColumnSchema,
  teamGroupingSchema,
  teamNameSchema,
  teamRoleSchema,
} from "@buffalo/schema";
import { z } from "zod";

export { teamRoleSchema };

export const teamSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  createdAt: z.string().datetime(),
  /** The one Organization this team speaks for, if any. */
  organizationId: z.string().min(1).nullable().default(null),
});
export type Team = z.infer<typeof teamSchema>;

/** What the team's table keeps beside the team: its columns and saved views. */
export const teamTableSchema = z.object({
  columns: z.array(teamColumnSchema).max(TEAM_LIMITS.columns).catch([]),
  groupings: z.array(teamGroupingSchema).max(TEAM_LIMITS.groupings).catch([]),
});
export type TeamTableSettings = z.infer<typeof teamTableSchema>;

export const teamMemberSchema = z.object({
  teamId: z.string().min(1),
  uid: z.string().min(1),
  role: teamRoleSchema,
  joinedAt: z.string().datetime(),
});
export type TeamMember = z.infer<typeof teamMemberSchema>;

/**
 * A way in, stored by the hash of its token. An invite is for one person and
 * one use, and runs out; the join link is the team's one reusable link, on
 * until an owner turns it off.
 */
export const teamInviteSchema = z.object({
  teamId: z.string().min(1),
  invitedBy: z.string().min(1),
  /** Who it's meant for, as the inviter typed it. Shown, never emailed. */
  label: z.string().trim().max(120).default(""),
  reusable: z.boolean().default(false),
  createdAt: z.string().datetime(),
  /** null for the join link, which lasts until it is turned off. */
  expiresAt: z.string().datetime().nullable(),
});
export type TeamInvite = z.infer<typeof teamInviteSchema>;

/** Invite and join-link tokens: 32 url-safe characters. */
export const teamTokenSchema = z.string().regex(/^[\w-]{32}$/u);

export const createTeamInputSchema = z
  .object({ name: teamNameSchema })
  .strict();
export const renameTeamInputSchema = createTeamInputSchema;
export const inviteInputSchema = z
  .object({ label: z.string().trim().max(120).default("") })
  .strict();
/**
 * The token in a join or invite address, or the bare token. The address the
 * team page copies goes through sign-in (`/signin?redirect=/projects?join=`),
 * so the token may sit inside `redirect`.
 */
export function joinTokenIn(link: string, origin: string): string | null {
  const raw = link.trim();
  if (teamTokenSchema.safeParse(raw).success) {
    return raw;
  }
  if (!URL.canParse(raw, origin)) {
    return null;
  }
  const url = new URL(raw, origin);
  const redirect = url.searchParams.get("redirect");
  const token =
    url.searchParams.get("join") ??
    (redirect && URL.canParse(redirect, origin)
      ? new URL(redirect, origin).searchParams.get("join")
      : null) ??
    "";
  return teamTokenSchema.safeParse(token).success ? token : null;
}

export const joinInputSchema = z.object({ token: teamTokenSchema }).strict();
export const memberRoleInputSchema = z
  .object({ role: teamRoleSchema })
  .strict();

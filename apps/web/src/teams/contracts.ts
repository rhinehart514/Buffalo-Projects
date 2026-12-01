// A team: the people who share projects, results and calls, and the rules
// its agent works by. Membership is one document per person so an account's
// memberships leave with the account and never take a team with them.

import { z } from "zod";

import type { OrganizationInterest } from "@/interest/contracts";

export const TEAM_INVITE_DAYS = 14;
export const TEAM_LIMIT = 20;

export const teamRoleSchema = z.enum(["owner", "member"]);
export type TeamRole = z.infer<typeof teamRoleSchema>;

/** What the team's own agent may do without asking a person first. */
export const agentRulesSchema = z.object({
  /** Answer questions from the projects' own facts. */
  answers: z.boolean().default(true),
  /** Send applications on its own at this fit (of 5); null = never. */
  appliesAt: z.number().int().min(1).max(5).nullable().default(4),
  /** Always asks a person first about these, in plain words. */
  asksFirst: z
    .string()
    .trim()
    .max(200)
    .default("Anything about money, people or a new promise"),
});
export type AgentRules = z.infer<typeof agentRulesSchema>;

export const teamSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  createdAt: z.string().datetime(),
  agent: agentRulesSchema.default(agentRulesSchema.parse({})),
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

export const teamInviteSchema = z.object({
  token: z.string().min(1),
  teamId: z.string().min(1),
  invitedBy: z.string().min(1),
  /** Who it's meant for, as the inviter typed it. Shown, never emailed. */
  label: z.string().trim().max(120).default(""),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});
export type TeamInvite = z.infer<typeof teamInviteSchema>;

export const createTeamInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
export const updateTeamInputSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    agent: agentRulesSchema.partial().optional(),
  })
  .refine((input) => input.name !== undefined || input.agent !== undefined, {
    message: "Nothing to change",
  });
export type UpdateTeamInput = z.infer<typeof updateTeamInputSchema>;
export const inviteInputSchema = z.object({
  label: z.string().trim().max(120).default(""),
});
export const revokeInviteInputSchema = z.object({
  token: z.string().min(1),
});
/** The one change to a member's place: the owner makes them owner. */
export const memberChangeInputSchema = z.object({
  role: z.literal("owner"),
});

/** A link still waiting to be used, as the owner sees it. */
export interface TeamInviteLine {
  token: string;
  url: string;
  label: string;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

/** A member as the team sees them. */
export interface TeamPerson {
  uid: string;
  role: TeamRole;
  joinedAt: string;
  name: string;
  login: string | null;
}

/** An open role at the Organization, as its public record lists it. */
export interface TeamOrganizationRole {
  /** The opening's record id, which corrections are keyed by. */
  id: string;
  title: string;
  href: string;
  where: string;
  seenAt: string;
}

/** An event the Organization holds, at its next date. */
export interface TeamOrganizationEvent {
  /** The event's record id, which corrections are keyed by. */
  id: string;
  name: string;
  href: string;
  date: string;
  where: string | null;
}

/**
 * The Organization a team speaks for, as the public record shows it: the team
 * sees what anyone could, gathered in one place, and gains no authority over
 * the record by being on the team.
 */
export interface TeamOrganization {
  id: string;
  slug: string;
  name: string;
  /** Who stands behind the public page: nobody yet, someone asking, or confirmed. */
  stewardship: "unclaimed" | "pending" | "stewarded" | "disputed";
  pageHref: string;
  roles: TeamOrganizationRole[];
  roleCount: number;
  events: TeamOrganizationEvent[];
  eventCount: number;
  /** Who followed it and who asked about its roles and events (interest/). */
  interest: OrganizationInterest;
}

export interface TeamView {
  team: Team;
  members: TeamPerson[];
  you: TeamRole;
  organization: TeamOrganization | null;
}

/** The owner is whoever holds the role; with none left, the earliest member. */
export function ownerOf(members: readonly TeamMember[]): string | null {
  const owner = members.find((member) => member.role === "owner");
  if (owner) {
    return owner.uid;
  }
  let earliest: TeamMember | undefined;
  for (const member of members) {
    if (!earliest || member.joinedAt.localeCompare(earliest.joinedAt) < 0) {
      earliest = member;
    }
  }
  return earliest?.uid ?? null;
}

/** The levels a teammate may see: everything but the owner's private work. */
export function sharedWithTeam(level: string): boolean {
  return level !== "private";
}

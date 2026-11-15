// The Team page's calls. Client-safe: only contracts and the request helper.

import { z } from "zod";

import {
  agentRulesSchema,
  teamRoleSchema,
  teamSchema,
  type AgentRules,
  type TeamView,
} from "./contracts";

import { organizationInterestSchema } from "@/interest/contracts";
import { clientRequest } from "@/lib/http/clientRequest";

const JSON_HEADERS = { "content-type": "application/json" };

const myTeamsSchema = z.object({
  teams: z.array(teamSchema.extend({ role: teamRoleSchema })),
});
const teamViewSchema = z.object({
  team: teamSchema,
  members: z.array(
    z.object({
      uid: z.string(),
      role: teamRoleSchema,
      joinedAt: z.string(),
      name: z.string(),
      login: z.string().nullable(),
    }),
  ),
  you: teamRoleSchema,
  organization: z
    .object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      stewardship: z.enum(["unclaimed", "pending", "stewarded", "disputed"]),
      pageHref: z.string(),
      roles: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          href: z.string(),
          where: z.string(),
          seenAt: z.string(),
        }),
      ),
      roleCount: z.number(),
      events: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          href: z.string(),
          date: z.string(),
          where: z.string().nullable(),
        }),
      ),
      eventCount: z.number(),
      interest: organizationInterestSchema.default({
        followers: 0,
        perTarget: {},
      }),
    })
    .nullable()
    .default(null),
});
const sharedSchema = z.object({
  members: z.array(
    z.object({
      person: z.object({ uid: z.string(), name: z.string() }),
      projects: z.array(z.object({ fullName: z.string(), name: z.string() })),
    }),
  ),
});
const inviteSchema = z.object({ url: z.string(), expiresAt: z.string() });
const joinedSchema = z.object({ team: teamSchema });

export type MyTeam = z.infer<typeof myTeamsSchema>["teams"][number];
export type SharedWork = z.infer<typeof sharedSchema>["members"];

export const teamClient = {
  async mine(): Promise<MyTeam[]> {
    return myTeamsSchema.parse(
      await clientRequest<unknown>("/api/teams", { cache: "no-store" }),
    ).teams;
  },
  async start(name: string): Promise<void> {
    await clientRequest("/api/teams", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ name }),
    });
  },
  async view(teamId: string): Promise<TeamView> {
    return teamViewSchema.parse(
      await clientRequest<unknown>(`/api/teams/${encodeURIComponent(teamId)}`, {
        cache: "no-store",
      }),
    );
  },
  async shared(teamId: string): Promise<SharedWork> {
    return sharedSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/${encodeURIComponent(teamId)}/projects`,
        {
          cache: "no-store",
        },
      ),
    ).members;
  },
  async rename(teamId: string, name: string): Promise<void> {
    await clientRequest(`/api/teams/${encodeURIComponent(teamId)}`, {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({ name }),
    });
  },
  async rules(teamId: string, agent: Partial<AgentRules>): Promise<void> {
    await clientRequest(`/api/teams/${encodeURIComponent(teamId)}`, {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({ agent: agentRulesSchema.partial().parse(agent) }),
    });
  },
  async invite(teamId: string, label: string): Promise<string> {
    return inviteSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/${encodeURIComponent(teamId)}/invites`,
        {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ label }),
        },
      ),
    ).url;
  },
  async remove(teamId: string, uid: string): Promise<void> {
    await clientRequest(
      `/api/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(uid)}`,
      { method: "DELETE" },
    );
  },
  async join(token: string): Promise<string> {
    return joinedSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/join/${encodeURIComponent(token)}`,
        {
          method: "POST",
        },
      ),
    ).team.name;
  },
};

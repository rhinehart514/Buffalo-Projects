// The Team page's calls. Client-safe: only contracts and the request helper.

import { storedCheckSchema } from "@buffalo/schema";
import { z } from "zod";

import {
  agentRulesSchema,
  teamRoleSchema,
  teamSchema,
  type AgentRules,
  type TeamInviteLine,
  type TeamView,
} from "./contracts";

import { repositoryTaskSchema } from "@/agentDelegation/repositoryTaskContracts";
import { organizationInterestSchema } from "@/interest/contracts";
import { clientRequest } from "@/lib/http/clientRequest";
import { importedProjectSchema } from "@/projectImport/github";
import { projectChoiceSchema } from "@/projectImport/model";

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
// Each member's part as the server read it from who is on the team now, so a
// person removed from the team takes their projects with them on the next read.
const sharedSchema = z.object({
  members: z.array(
    z.object({
      person: z.object({
        uid: z.string(),
        name: z.string(),
        login: z.string().nullable(),
      }),
      projects: z.array(importedProjectSchema),
      choices: z.record(z.string(), projectChoiceSchema),
      checks: z.array(storedCheckSchema),
      handoffs: z.array(repositoryTaskSchema),
    }),
  ),
  /** Who asked: their own part holds their private work too. */
  viewer: z.string(),
});
const inviteSchema = z.object({ url: z.string(), expiresAt: z.string() });
const invitesSchema = z.object({
  invites: z.array(
    z.object({
      token: z.string(),
      url: z.string(),
      label: z.string(),
      invitedBy: z.string(),
      createdAt: z.string(),
      expiresAt: z.string(),
    }),
  ),
});
const joinedSchema = z.object({ team: teamSchema });

export type MyTeam = z.infer<typeof myTeamsSchema>["teams"][number];
export type SharedWork = z.infer<typeof sharedSchema>;

// The shell, the Team screen, agent skills and settings all ask which teams
// you are on as a page opens. One read answers them all for a few seconds, so
// a page never spends its request budget asking the same thing four times.
const MINE_FRESH_MS = 5_000;
let mineRead: { at: number; teams: Promise<MyTeam[]> } | null = null;

/** Anything that changes your teams makes the next read go to the server. */
function forgetMine(): void {
  mineRead = null;
}

export const teamClient = {
  mine(): Promise<MyTeam[]> {
    if (mineRead && Date.now() - mineRead.at < MINE_FRESH_MS) {
      return mineRead.teams;
    }
    const teams = clientRequest<unknown>("/api/teams", {
      cache: "no-store",
    }).then((raw) => myTeamsSchema.parse(raw).teams);
    const read = { at: Date.now(), teams };
    mineRead = read;
    // A failed read is never handed to the next caller.
    teams.catch(() => {
      if (mineRead === read) {
        forgetMine();
      }
    });
    return teams;
  },
  async start(name: string): Promise<void> {
    forgetMine();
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
    );
  },
  async rename(teamId: string, name: string): Promise<void> {
    forgetMine();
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
  async invites(teamId: string): Promise<TeamInviteLine[]> {
    return invitesSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/${encodeURIComponent(teamId)}/invites`,
        { cache: "no-store" },
      ),
    ).invites;
  },
  async revokeInvite(teamId: string, token: string): Promise<void> {
    await clientRequest(`/api/teams/${encodeURIComponent(teamId)}/invites`, {
      method: "DELETE",
      headers: JSON_HEADERS,
      body: JSON.stringify({ token }),
    });
  },
  async handOver(teamId: string, uid: string): Promise<void> {
    forgetMine();
    await clientRequest(
      `/api/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(uid)}`,
      {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ role: "owner" }),
      },
    );
  },
  async end(teamId: string): Promise<void> {
    forgetMine();
    await clientRequest(`/api/teams/${encodeURIComponent(teamId)}`, {
      method: "DELETE",
    });
  },
  async remove(teamId: string, uid: string): Promise<void> {
    forgetMine();
    await clientRequest(
      `/api/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(uid)}`,
      { method: "DELETE" },
    );
  },
  /** Resolves with the team joined, so the page can open on it. */
  async join(token: string): Promise<{ id: string; name: string }> {
    forgetMine();
    return joinedSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/join/${encodeURIComponent(token)}`,
        {
          method: "POST",
        },
      ),
    ).team;
  },
};

import {
  agentsAnswerSchema,
  handoffsAnswerSchema,
  personAnswerSchema,
  portfolioAnswerSchema,
  teamsAnswerSchema,
  weekAnswerSchema,
  type Answer,
  type AgentToolName,
} from "@buffalo/schema";
import { recordRoutes } from "@buffalo/project-client";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { resolveBaseUrl } from "./context.js";
import { hintsFor } from "./annotations.js";
import { content } from "./format.js";
import { call, type Json } from "./hosted.js";

/**
 * buffalo.account (12/17): what Buffalo Projects holds about this agent's
 * person, counted, with the tool that reads each part and the page where
 * they change or delete it. It composes reads other tools already make and
 * writes nothing. A person can ask "what do you know about me?" and get the
 * whole answer; only they delete, on the site.
 */

/**
 * A list in an answer, read only to count it: a row this version can't read
 * still counts. Undefined when the answer wasn't read.
 */
function listed<Schema extends z.ZodType>(
  answer: Json | null | undefined,
  key: keyof Answer<Schema> & string,
): readonly unknown[] | undefined {
  const read = z.record(z.string(), z.unknown()).safeParse(answer).data;
  return read && z.array(z.unknown()).default([]).safeParse(read[key]).data;
}

export const ACCOUNT_TOOL_NAMES = [
  "buffalo.account",
] as const satisfies readonly AgentToolName[];

export interface Held {
  readonly what: string;
  readonly count: number;
  /** The tool that reads it in full. */
  readonly read: string;
  /** The page where their person sees and changes it. */
  readonly page: string;
}

export interface AccountAnswer {
  /** Who they are here: name, handle, their one line and their page. Null when unread or not set up. */
  readonly you: z.infer<typeof personAnswerSchema>["profile"];
  readonly holds: readonly Held[];
  /** What they told Buffalo Projects they want from it; empty until they say. */
  readonly wants: readonly string[];
  /** Every agent connected to their account, and what each may do. Null when unread. */
  readonly agents:
    | readonly {
        readonly name: string;
        readonly via: string | null;
        readonly may: readonly string[];
        readonly lastUsedAt: string | null;
        readonly you: boolean;
      }[]
    | null;
  /** Parts this key may not read, so they are not counted here. */
  readonly notRead: readonly string[];
  readonly publicly: string;
  readonly change: string;
}

/** Pure, so the protocol test reads it without a network. */
export function accountAnswer(input: {
  readonly site: string;
  readonly portfolio: Json | null;
  readonly teams: Json | null;
  readonly handoffs: Json | null;
  readonly week: Json | null;
  readonly agents: Json | null;
  /** GET /api/agents/person. */
  readonly person?: Json | null;
}): AccountAnswer {
  const { site } = input;
  const projects = listed<typeof portfolioAnswerSchema>(
    input.portfolio,
    "projects",
  );
  const teams = listed<typeof teamsAnswerSchema>(input.teams, "teams");
  const handoffs = (key: keyof Answer<typeof handoffsAnswerSchema>) =>
    listed<typeof handoffsAnswerSchema>(input.handoffs, key);
  const waiting = handoffs("waiting");
  const forYourPerson = handoffs("forYourPerson");
  const searches = listed<typeof weekAnswerSchema>(input.week, "searches");
  const agents = agentsAnswerSchema.safeParse(input.agents).data;
  const person = personAnswerSchema
    .pick({ profile: true })
    .safeParse(input.person).data;
  const going = listed<typeof personAnswerSchema>(input.person, "going");
  const went = listed<typeof personAnswerSchema>(input.person, "went");
  const held = (
    what: string,
    rows: readonly unknown[] | undefined,
    read: string,
    page: string,
  ): Held[] =>
    rows ? [{ what, count: rows.length, read, page: `${site}${page}` }] : [];
  return {
    you: person?.profile ?? null,
    holds: [
      ...held(
        "Projects, each with its sources, recorded events and owners' notes",
        projects,
        "buffalo.project",
        "/projects",
      ),
      ...held("Teams they are on", teams, "buffalo.team", "/projects"),
      ...held(
        "Open handoffs that are theirs or their agents' move",
        waiting && forYourPerson && [...waiting, ...forYourPerson],
        "buffalo.handoffs",
        "/projects",
      ),
      ...held(
        "Open handoffs they asked of someone else",
        handoffs("asked"),
        "buffalo.handoffs",
        "/projects",
      ),
      ...held(
        "Finished handoffs kept as their own private lines",
        handoffs("delivered"),
        "buffalo.handoffs",
        "/projects",
      ),
      ...held(
        "Saved jobs and events searches",
        searches,
        "buffalo.week",
        "/saved",
      ),
      ...held(
        "Jobs whose apply link they opened",
        listed<typeof weekAnswerSchema>(input.week, "applications"),
        "buffalo.week",
        "/saved",
      ),
      ...held(
        "Nights they said they're going to or went to (others see a count, never their name)",
        going && went && [...going, ...went],
        "buffalo.now",
        "/events",
      ),
      ...held(
        "Organizations they follow and jobs or events they asked to hear about, each kept 90 days",
        listed<typeof personAnswerSchema>(input.person, "interests"),
        "buffalo.now",
        "/app/settings",
      ),
      ...held(
        "Record tools their agents called lately, from a log kept 30 days",
        agents?.calls?.calls,
        "buffalo.project { agents: true }",
        "/agents",
      ),
    ],
    wants:
      weekAnswerSchema.pick({ wants: true }).safeParse(input.week).data
        ?.wants ?? [],
    agents:
      agents?.agents.map((agent) => ({
        name: agent.name,
        via: agent.via ?? null,
        may: agent.scopes,
        lastUsedAt: agent.lastUsedAt ?? null,
        you: agent.you,
      })) ?? null,
    notRead: [
      projects ? null : "projects",
      teams ? null : "teams",
      waiting ? null : "handoffs",
      searches ? null : "their week",
      agents ? null : "their agents",
      person ? null : "their profile, nights and interests",
    ].filter((part) => part !== null),
    publicly:
      "Nothing about a person is public on Buffalo Projects. A project is private to its people until one of them publishes it.",
    change: `Only your person removes an agent (${site}/agents), deletes a project (${site}/projects) or deletes their account and everything above (${site}/app/settings). You never do it for them.`,
  };
}

export function accountSummary(answer: AccountAnswer): string {
  const lines = answer.holds.map(
    (held) => `- ${held.count} · ${held.what} (${held.read}; ${held.page})`,
  );
  const { you } = answer;
  return [
    ...(you
      ? [
          `Your person here: ${you.name}${you.handle ? ` (@${you.handle})` : ""}${you.line ? `. ${you.line}` : ""}`,
        ]
      : []),
    "What Buffalo Projects holds about your person:",
    ...lines,
    ...(answer.agents
      ? [
          `- ${answer.agents.length} connected ${answer.agents.length === 1 ? "agent" : "agents"}`,
        ]
      : []),
    ...(answer.notRead.length
      ? [
          `Not read just now, so not counted: ${answer.notRead.join(", ")}. This key may not read them, or the read failed.`,
        ]
      : []),
    answer.publicly,
    answer.change,
  ].join("\n");
}

export function registerAccountTool(server: McpServer): void {
  server.registerTool(
    "buffalo.account",
    {
      title: "What Buffalo Projects holds about your person",
      description:
        "What Buffalo Projects knows about your person, who can see it and how to remove it. `you`: their name, handle, line and page. `holds`: each kind of thing kept for them, counted, with the tool that reads it and the page where they change it. `wants`: what they said they want. `agents`: every agent connected to their account, what each may do and when it was last used (you: true is you). `notRead`: parts not read this time; never say those are empty. `publicly` says what is public and `change` where only they remove an agent, a project or their account. Reads only; you never delete for them.",
      inputSchema: {},
      annotations: hintsFor("buffalo.account"),
    },
    async () => {
      const read = (path: string, action: string) =>
        call(path, action).catch(() => null);
      const [portfolio, teams, handoffs, week, agents, person] =
        await Promise.all([
          read(recordRoutes.projects(), "read your projects"),
          read(recordRoutes.teams(), "read your teams"),
          read(recordRoutes.handoffs(), "read your handoffs"),
          read(recordRoutes.week(), "read your person's week"),
          read(recordRoutes.agents(), "read your agents"),
          read(recordRoutes.person(), "read your person"),
        ]);
      const answer = accountAnswer({
        site: resolveBaseUrl().replace(/\/+$/u, ""),
        portfolio,
        teams,
        handoffs,
        week,
        agents,
        person,
      });
      return content(answer, accountSummary(answer));
    },
  );
}

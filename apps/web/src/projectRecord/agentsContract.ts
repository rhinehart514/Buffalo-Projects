// What GET /api/agents sends, decoded by the Agents page. Client-safe.

import { agentScopeSchema, eventKindSchema } from "@buffalo/schema";
import { z } from "zod";

export const agentRowSchema = z.object({
  id: z.string(),
  /** The agent's name, without the "(signed in)" its key label carries. */
  name: z.string(),
  /** Connected by signing in from the agent, or by pasting a key. */
  via: z.enum(["sign-in", "key"]),
  scopes: z.array(agentScopeSchema),
  /** null: every project its person is on, now and later. */
  projects: z.array(z.object({ id: z.string(), name: z.string() })).nullable(),
  createdAt: z.string(),
  /** When its key last reached the server, a read or a write, to the hour. */
  lastUsedAt: z.string().nullable(),
  /**
   * When it last recorded something in the window, read from the same events
   * as weeks, so the two always agree; null when weeks is all zeros.
   */
  lastRecordedAt: z.string().nullable(),
  /** Events it recorded each week, oldest first, the last ending now. */
  weeks: z.array(z.number()),
  /** The agent asking (only ever true when an agent reads this). */
  you: z.boolean(),
});
export type AgentRow = z.infer<typeof agentRowSchema>;

export const agentActivitySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  agentId: z.string(),
  agentName: z.string(),
  /** false: a teammate's agent, on a project you share. */
  yours: z.boolean(),
  kind: eventKindSchema,
  title: z.string(),
  at: z.string(),
});

export const agentsViewSchema = z.object({
  agents: z.array(agentRowSchema),
  recent: z.array(agentActivitySchema),
  /** The projects an agent can be limited to: every one the reader reaches. */
  projects: z.array(z.object({ id: z.string(), name: z.string() })),
  weeksEndAt: z.string(),
  /** The calls log; null when it failed to read, absent from an older server. */
  calls: z
    .lazy(() => agentCallsViewSchema)
    .nullable()
    .optional(),
});
export type AgentsView = z.infer<typeof agentsViewSchema>;

/** PATCH /api/agent-keys?id= */
export const agentKeyPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    /** null reaches every project; a list limits it to those. */
    projectIds: z
      .array(
        z
          .string()
          .min(1)
          .max(128)
          .regex(/^[A-Za-z0-9_-]+$/u),
      )
      .max(500)
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (patch) => patch.name !== undefined || patch.projectIds !== undefined,
    {
      message: "Change the name or the projects",
    },
  );

/** What each scope lets an agent do, in the words people read. */
export const SCOPE_WORDS = {
  read: "Read your projects",
  record: "Add notes and updates to your projects",
  sources: "Connect sources",
  manage: "Create and pause projects",
  team: "Read your teams and fill in their columns",
  loops: "Nothing (retired)",
} as const satisfies Record<z.infer<typeof agentScopeSchema>, string>;

/*
 * Agent calls (12/14): one row per record tool an agent called through the
 * builder MCP, written by the MCP route after the call answers. Server-only
 * storage in agentCallStore.ts (no client rule reaches it); a person reads
 * their own on /agents and an agent reads them through its own reach.
 */

/** What the store keeps of one call: the tool and which record, never its arguments' text. */
export const agentCallDetailSchema = z
  .object({
    /** Events sent with buffalo.record, projects with buffalo.start, candidates with buffalo.onboard. */
    count: z.number().int().min(0).max(1000).optional(),
    /** The source kind buffalo.attach attached, what buffalo.team_ask asked, or "move" when buffalo.handoff moved one. */
    kind: z.string().max(40).optional(),
    /** The connector buffalo.connect named. */
    connector: z.string().max(40).optional(),
    /** buffalo.connect sent a key (true) or asked for a link (false). */
    withKey: z.boolean().optional(),
    /** Which fields buffalo.update changed. */
    fields: z
      .array(z.enum(["name", "line"]))
      .max(2)
      .optional(),
  })
  .strict();
export type AgentCallDetail = z.infer<typeof agentCallDetailSchema>;

export const agentCallSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  agentName: z.string(),
  tool: z.string(),
  /** read: it only looked; changed: it wrote to the record. */
  did: z.enum(["read", "changed"]),
  /** One plain line: "Read zod’s record", "Attached a site to ky". */
  words: z.string(),
  projectId: z.string().nullable(),
  projectName: z.string().nullable(),
  /** false: the call was refused or failed; nothing it asked for happened. */
  ok: z.boolean(),
  at: z.string(),
});
export type AgentCall = z.infer<typeof agentCallSchema>;

export const agentCallsViewSchema = z.object({
  /** Newest first. */
  calls: z.array(agentCallSchema),
  /**
   * Calls each hour for the last 24, oldest first, the last the hour now
   * runs in; null on a read that only asks what is new.
   */
  hours: z.array(z.number()).nullable(),
  /** Hours counted only the newest calls the read could hold: the strip is a floor. */
  hoursCapped: z.boolean(),
  /** The hour `hours` ends in (its start), and the time this answered. */
  hourAt: z.string(),
  at: z.string(),
});
export type AgentCallsView = z.infer<typeof agentCallsViewSchema>;

/** Record tools that only read. Everything else changes something. */
const READ_TOOLS: ReadonlySet<string> = new Set([
  "buffalo.project",
  "buffalo.onboard",
  "buffalo.funding",
  "buffalo.handoffs",
  "buffalo.team",
  "buffalo.roles",
  "buffalo.week",
  "buffalo.now",
  "buffalo.account",
]);

export function callDid(tool: string): AgentCall["did"] {
  return READ_TOOLS.has(tool) ? "read" : "changed";
}

function connectorName(connector: string | undefined): string {
  return connector === "stripe"
    ? "Stripe"
    : connector === "plausible"
      ? "Plausible"
      : "a source";
}

function count(n: number | undefined, one: string, many = `${one}s`) {
  const value = n ?? 0;
  return `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;
}

/** "zod’s" for a project; "a project’s" when it is gone or out of reach. */
function whose(name: string | null): string {
  return name ? `${name}’s` : "a project’s";
}

/** Each line's opening verb, as "Tried to …" takes it. */
const BASE_VERB: readonly (readonly [string, string])[] = [
  ["Read ", "read "],
  ["Started ", "start "],
  ["Checked ", "check "],
  ["Added ", "add "],
  ["Attached ", "attach "],
  ["Connected ", "connect "],
  ["Asked for ", "ask for "],
  ["Renamed ", "rename "],
  ["Changed ", "change "],
  ["Handed off ", "hand off "],
  ["Moved ", "move "],
  ["Filled in ", "fill in "],
  ["Drafted ", "draft "],
  ["Used ", "use "],
];

/** A call that was refused or failed: "Tried to rename ky". */
export function triedWords(words: string): string {
  const verb = BASE_VERB.find(([past]) => words.startsWith(past));
  return verb ? `Tried to ${verb[1]}${words.slice(verb[0].length)}` : words;
}

/**
 * What a call did, in one plain line from the tool and the record it
 * named. Only what the call itself carried: never a guess at its result.
 */
export function callWords(
  tool: string,
  projectName: string | null,
  hasProject: boolean,
  detail: AgentCallDetail,
): string {
  const p = projectName ?? "a project";
  switch (tool) {
    case "buffalo.project":
      return hasProject
        ? `Read ${whose(projectName)} page`
        : "Read your projects";
    case "buffalo.onboard":
      return detail.count
        ? `Checked ${count(detail.count, "repo or site", "repos and sites")} to bring in`
        : "Read what to bring in";
    case "buffalo.start":
      return `Started ${count(detail.count, "project")}`;
    case "buffalo.record":
      return `Added ${count(detail.count, "update")} to ${p}`;
    case "buffalo.attach":
      return `Attached a ${detail.kind ?? "source"} to ${p}`;
    case "buffalo.connect": {
      const name = connectorName(detail.connector);
      return detail.withKey
        ? `Connected ${name} to ${p}`
        : `Asked for a link to connect ${name} to ${p}`;
    }
    case "buffalo.update":
      return detail.fields?.includes("name")
        ? `Renamed ${p}`
        : `Changed ${whose(projectName)} line`;
    case "buffalo.funding":
      return `Read ${whose(projectName)} funding packet`;
    case "buffalo.handoffs":
      return hasProject ? `Read handoffs on ${p}` : "Read its handoffs";
    case "buffalo.handoff":
      return detail.kind === "move"
        ? `Moved a handoff on ${p}`
        : `Handed off work on ${p}`;
    // Calls logged before the two tools became one (12/17).
    case "buffalo.handoff_state":
      return `Moved a handoff on ${p}`;
    case "buffalo.team":
      return hasProject ? "Read a team’s table" : "Read your teams";
    case "buffalo.column":
      return `Filled in a team column for ${p}`;
    case "buffalo.team_ask":
      return detail.kind === "start"
        ? "Asked you to start a team"
        : detail.kind === "join"
          ? "Read a team’s join link"
          : detail.kind === "invite"
            ? "Made an invite to a team"
            : "Asked you to change a team";
    case "buffalo.share":
      return detail.kind === "off"
        ? `Turned off a note shared from ${p}`
        : detail.kind === "note"
          ? `Shared a note about ${p} by link`
          : `Read the notes shared from ${p}`;
    case "buffalo.roles":
      return "Read your organization’s jobs";
    case "buffalo.role_draft":
      return "Drafted a job for your organization";
    case "buffalo.week":
      return "Read your week";
    case "buffalo.now":
      return "Read what needs you now";
    case "buffalo.account":
      return "Read what is held about you";
    default:
      return `Used ${tool}`;
  }
}

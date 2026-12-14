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
export type AgentActivity = z.infer<typeof agentActivitySchema>;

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
  record: "Add to the record",
  sources: "Connect sources",
  manage: "Create and pause projects",
  team: "Read your teams and fill in their columns",
  loops: "Nothing (retired)",
} as const satisfies Record<z.infer<typeof agentScopeSchema>, string>;

/** What an event says it was, for one plain line of activity. */
export const KIND_VERB = {
  note: "Noted",
  check: "Ran a check",
  measure: "Measured",
  commit: "Recorded a commit",
  release: "Recorded a release",
  deploy: "Recorded a deploy",
  submission: "Recorded an application",
} as const satisfies Partial<Record<z.infer<typeof eventKindSchema>, string>>;

/** One plain line's verb for what an agent recorded. */
export function kindVerb(kind: AgentActivity["kind"]): string {
  return (
    new Map<string, string>(Object.entries(KIND_VERB)).get(kind) ?? "Recorded"
  );
}

/*
 * Agent calls (12/14): one row per record tool an agent called through the
 * builder MCP, written by the MCP route after the call answers. Server-only
 * storage in agentCallStore.ts (no client rule reaches it); a person reads
 * their own on /agents and an agent reads them through its own reach.
 */

/** What the store keeps of one call: the tool and which record, never its arguments' text. */
export const agentCallDetailSchema = z
  .object({
    /** Events sent with buffalo.record, projects with buffalo.start. */
    count: z.number().int().min(0).max(1000).optional(),
    /** The source kind buffalo.attach attached. */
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
  "buffalo.funding",
  "buffalo.handoffs",
  "buffalo.team",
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
  ["Added ", "add "],
  ["Attached ", "attach "],
  ["Connected ", "connect "],
  ["Asked for ", "ask for "],
  ["Renamed ", "rename "],
  ["Changed ", "change "],
  ["Handed off ", "hand off "],
  ["Moved ", "move "],
  ["Filled in ", "fill in "],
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
        ? `Read ${whose(projectName)} record`
        : "Read your projects";
    case "buffalo.start":
      return `Started ${count(detail.count, "project")}`;
    case "buffalo.record":
      return `Added ${count(detail.count, "thing")} to ${whose(projectName)} record`;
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
      return `Handed off work on ${p}`;
    case "buffalo.handoff_state":
      return `Moved a handoff on ${p}`;
    case "buffalo.team":
      return hasProject ? "Read a team’s table" : "Read your teams";
    case "buffalo.column":
      return `Filled in a team column for ${p}`;
    default:
      return `Used ${tool}`;
  }
}

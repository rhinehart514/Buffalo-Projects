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

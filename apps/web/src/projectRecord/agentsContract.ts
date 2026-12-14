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

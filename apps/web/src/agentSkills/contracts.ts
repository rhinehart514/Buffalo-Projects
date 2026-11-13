// Agent skills as the Team page and a new column read them. Client-safe.

import { z } from "zod";

export const teamAgentSkillSchema = z.object({
  name: z.string(),
  description: z.string(),
  /** Everyone on the team who has it. */
  people: z.array(
    z.object({
      uid: z.string(),
      name: z.string(),
      login: z.string().nullable(),
    }),
  ),
  /** The result column it fills: a key it posts, or one its name matches. */
  column: z.object({ key: z.string(), label: z.string() }).nullable(),
  /** Derived from results and hand-offs, never stored. */
  lastRun: z
    .object({
      at: z.string(),
      /** done or failed for a hand-off; posted when it left a result. */
      outcome: z.enum(["done", "failed", "posted"]),
      /** The result's own few words, when it posted one. */
      verdict: z.string().nullable(),
      tone: z.enum(["yes", "if", "no"]).nullable(),
    })
    .nullable(),
  /** Hand-offs that finished, and how many of those went well. */
  handoffs: z.object({ done: z.number(), failed: z.number() }),
  /** The last measured values of its column, oldest first. */
  trend: z.array(z.number()),
});
export type TeamAgentSkill = z.infer<typeof teamAgentSkillSchema>;

export const teamAgentSkillsSchema = z.object({
  skills: z.array(teamAgentSkillSchema),
});

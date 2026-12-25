// What an agent hands over to keep an Organization's jobs current, and what
// the team sees about it on its page. Client-safe: shapes only.

import { z } from "zod";

/** Room for every opening a small employer has, inside one atomic write. */
export const OPENINGS_MAX = 100;

const openingSchema = z
  .object({
    /** From buffalo.roles or an earlier answer; a new job has none. */
    id: z.string().trim().min(1).max(128).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().min(1).max(6000).optional(),
    /** As the employer states it. */
    pay: z.string().trim().min(1).max(120).optional(),
    /** The employer's word that fewer than four people work there. */
    underFourPeople: z.literal(true).optional(),
    location: z.string().trim().min(1).max(160).optional(),
    /** A link, an email or a phone number. */
    apply: z.string().trim().min(3).max(2000).optional(),
  })
  .strict();
export type Opening = z.infer<typeof openingSchema>;

export const roleSyncSchema = z
  .object({
    /** Needed only when the person keeps more than one page. */
    organizationId: z.string().trim().min(1).max(200).optional(),
    /** New for each new list; the same one again replays the first answer. */
    idempotencyKey: z.string().trim().min(1).max(100),
    /** The employer's whole list of current openings. */
    openings: z.array(openingSchema).max(OPENINGS_MAX),
    /** Ids or titles the employer says are filled. */
    filled: z
      .array(z.string().trim().min(1).max(160))
      .max(OPENINGS_MAX)
      .optional(),
    /** Needed to send an empty list, or to take down more than half. */
    allowLargeDrop: z.boolean().optional(),
  })
  .strict();
export type RoleSync = z.infer<typeof roleSyncSchema>;

export const agentChangeKinds = [
  "posted",
  "changed",
  "reopened",
  "filled",
  "closed",
  "confirmed",
] as const;
export type AgentChangeKind = (typeof agentChangeKinds)[number];

export const agentJobsSchema = z.object({
  /** The reader's own agents, and any a teammate has switched on. */
  agents: z.array(
    z.object({
      keyId: z.string(),
      name: z.string(),
      on: z.boolean(),
      mine: z.boolean(),
    }),
  ),
  /** What agents changed lately, newest first. */
  changes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      kind: z.enum(agentChangeKinds),
      agentName: z.string(),
      at: z.string(),
      undone: z.boolean(),
    }),
  ),
});
export type AgentJobs = z.infer<typeof agentJobsSchema>;

// What the record's routes send to a screen. Client-safe: zod and the shared
// record contracts only, so screens decode every response instead of trusting it.

import {
  actorSchema,
  agentKeySchema,
  recordEventSchema,
  recordLoopSchema,
  recordProjectSchema,
  recordSourceSchema,
  sourceKindSchema,
} from "@buffalo/schema";
import { z } from "zod";

export const stageSchema = z.enum(["idea", "building", "live", "used", "paid"]);
export type Stage = z.infer<typeof stageSchema>;

export const attentionSchema = z.object({
  why: z.enum(["needs-person", "unclaimed", "failing", "quiet"]),
  title: z.string(),
  loopId: z.string().nullable(),
  since: z.string(),
});
export type Attention = z.infer<typeof attentionSchema>;

export const projectStateSchema = z.object({
  stage: stageSchema,
  publicStage: stageSchema,
  lastMovementAt: z.string().nullable(),
  quiet: z.boolean(),
  measures: z.array(
    z.object({
      name: z.string(),
      value: z.number(),
      unit: z.string(),
      target: z.number().nullable(),
      at: z.string(),
    }),
  ),
  failingChecks: z.array(
    z.object({
      name: z.string(),
      at: z.string(),
      sourceId: z.string().nullable(),
    }),
  ),
  open: z.object({ any: z.number(), person: z.number(), claimed: z.number() }),
  attention: z.array(attentionSchema),
  activeAgents: z.array(
    z.object({ label: z.string(), holderId: z.string(), at: z.string() }),
  ),
  checks: z.array(
    z.object({
      name: z.string(),
      result: z.enum(["pass", "warn", "fail"]),
      simulated: z.boolean(),
      title: z.string(),
      at: z.string(),
    }),
  ),
  openBySeverity: z.record(
    z.enum(["critical", "high", "medium", "low", "info", "unrated"]),
    z.number(),
  ),
  next: z
    .object({
      title: z.string(),
      loopId: z.string(),
      claimedBy: actorSchema.nullable(),
    })
    .nullable(),
  activity: z.array(z.number()),
  sources: z.array(z.object({ kind: sourceKindSchema, label: z.string() })),
});

/** Who a uid is, for a face and a name beside what they did. */
export const personSchema = z.object({
  name: z.string(),
  initials: z.string(),
  photo: z.string().nullable(),
});
export const peopleSchema = z.record(z.string(), personSchema);
export type People = z.infer<typeof peopleSchema>;

export const portfolioRowSchema = z.object({
  project: recordProjectSchema.pick({
    id: true,
    name: true,
    line: true,
    status: true,
    visibility: true,
    revision: true,
    memberIds: true,
  }),
  state: projectStateSchema,
});
export type PortfolioRowView = z.infer<typeof portfolioRowSchema>;

export const portfolioResponseSchema = z.object({
  projects: z.array(portfolioRowSchema),
  people: peopleSchema,
});

export const feedItemSchema = z.object({
  project: z.object({ id: z.string(), name: z.string() }),
  event: recordEventSchema,
});
export type FeedItemView = z.infer<typeof feedItemSchema>;

export const feedResponseSchema = z.object({
  items: z.array(feedItemSchema),
  people: peopleSchema,
});

export const briefResponseSchema = z.object({
  project: recordProjectSchema,
  sources: z.array(recordSourceSchema),
  state: projectStateSchema,
  openLoops: z.array(recordLoopSchema),
  recent: z.array(recordEventSchema),
  seen: z
    .object({ at: z.string().nullable(), newByOthers: z.number() })
    .nullable(),
  people: peopleSchema,
});
export type BriefView = z.infer<typeof briefResponseSchema>;

export const todayResponseSchema = z.object({
  you: z.string(),
  portfolio: z.array(portfolioRowSchema),
  /** When you last opened each project; null for never. */
  seen: z.record(z.string(), z.string().nullable()),
  /** Others' work across the portfolio since the start of yesterday. */
  lately: z.array(feedItemSchema),
  /** Decisions across the portfolio, newest first: what was settled and why. */
  decisions: z.array(feedItemSchema),
  people: peopleSchema,
});
export type TodayView = z.infer<typeof todayResponseSchema>;

export const agentKeysResponseSchema = z.object({
  keys: z.array(agentKeySchema.omit({ secretHash: true })),
});
export const mintedKeySchema = z.object({
  key: agentKeySchema.omit({ secretHash: true }),
  token: z.string(),
});

/** "smoke" reads "Smoke"; a short name like "seo" is an acronym, "SEO". */
export function checkName(name: string): string {
  return name.length <= 3
    ? name.toUpperCase()
    : `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

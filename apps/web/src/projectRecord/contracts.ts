// What the record's routes send to a screen. Client-safe: zod and the shared
// record contracts only, so screens decode every response instead of trusting it.

import {
  actorSchema,
  agentKeySchema,
  boundarySettingSchema,
  boundarySurfaceSchema,
  briefSectionSchema,
  loopKindSchema,
  recordEventSchema,
  recordStageSchema,
  recordLoopSchema,
  recordProjectSchema,
  recordRunSchema,
  recordSourceSchema,
  sourceKindSchema,
} from "@buffalo/schema";
import { z } from "zod";

export const stageSchema = recordStageSchema;
export type Stage = z.infer<typeof stageSchema>;

export const attentionSchema = z.object({
  why: z.enum(["needs-person", "unclaimed", "failing", "quiet"]),
  title: z.string(),
  loopId: z.string().nullable(),
  since: z.string(),
  kind: loopKindSchema.nullable().catch(null),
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
  flow: z.object({ opened: z.array(z.number()), closed: z.array(z.number()) }),
  assigned: z.array(
    z.object({
      loopId: z.string(),
      title: z.string(),
      holderId: z.string(),
      label: z.string().nullable(),
      run: z.string().nullable(),
    }),
  ),
  sources: z.array(z.object({ kind: sourceKindSchema, label: z.string() })),
  boundaries: z.record(boundarySurfaceSchema, boundarySettingSchema),
  nextStage: z
    .object({
      to: stageSchema,
      items: z.array(
        z.object({
          label: z.string(),
          done: z.boolean(),
          who: z.enum(["you", "agents"]),
          section: briefSectionSchema.nullable().catch(null),
          loopId: z.string().nullable(),
        }),
      ),
    })
    .nullable(),
});

/** One recorded day of a project. */
export const trendDaySchema = z.object({
  day: z.string(),
  stage: z.number(),
  open: z.number(),
  serious: z.number(),
  opened: z.number(),
  closed: z.number(),
  pass: z.number(),
  checks: z.number(),
  activity: z.number(),
});
export type TrendDayView = z.infer<typeof trendDaySchema>;
export const trendSchema = z.array(trendDaySchema).catch([]);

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
    groups: true,
  }),
  state: projectStateSchema,
  trend: z.array(trendDaySchema),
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

export const briefReadSchema = z.object({
  holderId: z.string(),
  label: z.string(),
  version: z.number(),
  at: z.string(),
});
export type BriefRead = z.infer<typeof briefReadSchema>;

export const briefResponseSchema = z.object({
  project: recordProjectSchema,
  sources: z.array(recordSourceSchema),
  state: projectStateSchema,
  openLoops: z.array(recordLoopSchema),
  recent: z.array(recordEventSchema),
  seen: z
    .object({ at: z.string().nullable(), newByOthers: z.number() })
    .nullable(),
  trend: z.array(trendDaySchema),
  people: peopleSchema,
  /** Which agents last read the brief, and which version: stale ones show. */
  briefReads: z.array(briefReadSchema),
});
export type BriefView = z.infer<typeof briefResponseSchema>;

export const todayResponseSchema = z.object({
  you: z.string(),
  portfolio: z.array(portfolioRowSchema),
  /** When you last opened each project; null for never. */
  seen: z.record(z.string(), z.string().nullable()),
  /** Others' work across the portfolio since the start of yesterday. */
  lately: z.array(feedItemSchema),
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

/**
 * A check's name for people: "smoke" reads "Smoke", "seo-audit" reads "SEO
 * audit". A word of three letters or fewer is taken for an acronym.
 */
export function checkName(name: string): string {
  return name
    .split(/[-_\s]+/u)
    .filter(Boolean)
    .map((word, index) =>
      word.length <= 3
        ? word.toUpperCase()
        : index === 0
          ? `${word.charAt(0).toUpperCase()}${word.slice(1)}`
          : word,
    )
    .join(" ");
}

/** A person's agent: who runs it, what it can do, what waits for it. */
export const crewAgentSchema = z.object({
  holderId: z.string(),
  label: z.string(),
  lastUsedAt: z.string().nullable(),
  skills: z.array(z.object({ name: z.string(), description: z.string() })),
  queued: z.number(),
});
export type CrewAgentView = z.infer<typeof crewAgentSchema>;

export const crewResponseSchema = z.object({
  people: peopleSchema,
  agents: z.array(crewAgentSchema),
  /** Every group name on your projects, for adding a project to one. */
  groups: z.array(z.string()),
});
export type CrewView = z.infer<typeof crewResponseSchema>;

export const runViewSchema = z.object({
  run: recordRunSchema,
  items: z.array(
    z.object({
      projectId: z.string(),
      projectName: z.string(),
      status: z.enum(["waiting", "running", "done", "dropped", "skipped"]),
      note: z.string().nullable(),
    }),
  ),
});
export type RunViewModel = z.infer<typeof runViewSchema>;
export const runsResponseSchema = z.object({ runs: z.array(runViewSchema) });

export const inboxItemSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  loopId: z.string(),
  kind: z.enum(["finding", "task", "question", "decision"]),
  title: z.string(),
  severity: z.string().nullable(),
  run: z.object({ id: z.string(), skill: z.string() }).nullable(),
  label: z.string().nullable(),
  assignedAt: z.string(),
});
export const inboxResponseSchema = z.object({
  items: z.array(inboxItemSchema),
});

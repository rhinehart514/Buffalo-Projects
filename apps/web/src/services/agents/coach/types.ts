// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COACH AGENT TYPES
// Zod schemas for structured output validation.
// Per spec §7: every output is validated before persistence.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import type { Builder, Metric, Milestone, Project } from "@/types/accelerator";

// ── Context types (input to agent) ──────────────────────────────────

export interface BuilderContext {
  builder: Pick<
    Builder,
    | "uid"
    | "handle"
    | "name"
    | "oneLiner"
    | "evidenceTrack"
    | "cohortId"
    | "currentWeek"
    | "targetRoles"
    | "school"
    | "major"
  >;
  projects: Array<Pick<Project, "id" | "title" | "description" | "projectUrl">>;
  recentMilestones: Array<{
    id: string;
    shipped: string;
    learned: string;
    next: string;
    publishedAt?: Date;
    metric?: Milestone["metric"];
  }>;
  metricSummaries: Record<
    string,
    { latest: number; delta30d: number; unit: Metric["unit"] }
  >;
  vouchCount: number;
  notablePhrases: string[];
}

export interface EvidenceBundle {
  github?: {
    commits: Array<{
      sha: string;
      message: string;
      repo: string;
      occurredAt: Date;
    }>;
    releases: Array<{
      tag: string;
      name: string;
      repo: string;
      occurredAt: Date;
    }>;
  };
  square?: {
    recentOrders: Array<{ id: string; total: number; occurredAt: Date }>;
    revenueDelta: { since: Date; current: number; pct: number };
  };
  instagram?: {
    recentPosts: Array<{ id: string; caption: string; occurredAt: Date }>;
    followerDelta: { current: number; delta30d: number };
  };
  substack?: {
    recentPosts: Array<{ id: string; title: string; occurredAt: Date }>;
    subscriberDelta: { current: number; delta30d: number };
  };
  gbp?: {
    recentReviews: Array<{
      id: string;
      rating: number;
      comment: string;
      occurredAt: Date;
    }>;
    ratingDelta: { current: number; delta30d: number };
  };
  manual?: {
    entries: Array<{ id: string; title: string; occurredAt: Date }>;
  };
}

export interface PodContext {
  pod: { name: string; memberCount: number; accountabilityPartnerUid?: string };
  weeklyMedianPublishedMilestones: number;
  builderWeeklyPublishedMilestones: number;
  driftLevel: "green" | "yellow" | "red";
}

// ── Output schemas (strict JSON validation) ─────────────────────────

export const SuggestedMetricSchema = z.object({
  label: z.string(),
  value: z.number(),
  unit: z.enum(["usd", "count", "percent"]),
  source: z.string(),
});

export const WeeklySummaryOutputSchema = z.object({
  shipped: z.string().min(10).max(500),
  learned: z.string().min(10).max(500),
  next: z.string().min(10).max(500),
  evidenceRefs: z.array(z.string()),
  confidence: z.enum(["high", "medium", "low"]),
  suggestedMetric: SuggestedMetricSchema.nullable(),
});

export type WeeklySummaryOutput = z.infer<typeof WeeklySummaryOutputSchema>;

export const CitationSchema = z.object({
  text: z.string(),
  refId: z.string(),
});

export const PitchOutputSchema = z.object({
  pitch: z.string().min(20).max(800),
  citations: z.array(CitationSchema),
  hookLine: z.string().min(10).max(150),
});

export type PitchOutput = z.infer<typeof PitchOutputSchema>;

export const SlideOutlineSchema = z.object({
  slideNo: z.number(),
  headline: z.string(),
  bullets: z.array(z.string()),
});

export const DemoScriptOutputSchema = z.object({
  sections: z.object({
    hook: z.string(),
    problem: z.string(),
    whatYouBuilt: z.string(),
    evidence: z.string(),
    ask: z.string(),
  }),
  slideOutline: z.array(SlideOutlineSchema),
  estimatedDurationSeconds: z.number(),
  citations: z.array(CitationSchema),
});

export type DemoScriptOutput = z.infer<typeof DemoScriptOutputSchema>;

export const CanvasBlockOutputSchema = z.object({
  draft: z.string().min(20).max(500),
  citations: z.array(CitationSchema),
});

export type CanvasBlockOutput = z.infer<typeof CanvasBlockOutputSchema>;

export const DriftOutputSchema = z.object({
  driftLevel: z.enum(["green", "yellow", "red"]),
  primaryReason: z.string(),
  nudgeDraft: z.string().nullable(),
});

export type DriftOutput = z.infer<typeof DriftOutputSchema>;

export const TitleTagOutputSchema = z.object({
  title: z.string().min(5).max(80),
  tags: z.array(z.string()).min(1).max(5),
  suggestedKind: z.enum(["shipped", "learned", "event", "metric", "launch"]),
});

export type TitleTagOutput = z.infer<typeof TitleTagOutputSchema>;

export const HallucinationCheckOutputSchema = z.object({
  hasUngroundedClaims: z.boolean(),
  issues: z.array(
    z.object({
      claim: z.string(),
      reason: z.string(),
    }),
  ),
});

export type HallucinationCheckOutput = z.infer<
  typeof HallucinationCheckOutputSchema
>;

// ── Draft types ─────────────────────────────────────────────────────

export type DraftType =
  | "weekly-summary"
  | "pitch"
  | "demo-script"
  | "canvas-block"
  | "title-tag";

export interface CoachDraft {
  id: string;
  builderId: string;
  type: DraftType;
  output: Record<string, unknown>;
  /** If this draft creates a milestone, its ID. */
  milestoneDraftId?: string;
  /** Parent action if this is a refinement. */
  parentActionId?: string;
  hallucinationFlag?: boolean;
  status: "pending" | "approved" | "rejected" | "edited";
  createdAt: Date;
  resolvedAt?: Date;
}

// ── Request types ───────────────────────────────────────────────────

export interface DraftSummaryRequest {
  weekOf?: string; // ISO date of Monday
}

export interface DraftPitchRequest {
  format: "paragraph" | "bullet" | "slide";
  target?: string; // 'generic' | 'employer:<orgId>'
}

export interface DraftDemoScriptRequest {
  minutes: 3 | 5;
}

export interface DraftCanvasBlockRequest {
  blockKey:
    | "whoIServe"
    | "whatIShip"
    | "howIMeasure"
    | "whoVerifies"
    | "whatsNext";
}

export interface RefineRequest {
  actionId: string;
  instruction: string;
}

import { z } from "zod";

export const evidenceCheckSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("json-field"),
      path: z
        .array(z.union([z.string().max(120), z.number().int().nonnegative()]))
        .max(12),
      expected: z.union([
        z.string().max(2000),
        z.number(),
        z.boolean(),
        z.null(),
      ]),
    })
    .strict(),
  z
    .object({
      kind: z.literal("text-includes"),
      expected: z.string().min(8).max(1000),
    })
    .strict(),
]);
export const opportunitySourceSchema = z
  .object({
    id: z.string().min(1).max(100),
    label: z.string().min(1).max(200),
    url: z.url(),
    checks: z.array(evidenceCheckSchema).min(1).max(12),
    facts: z.array(z.string().min(1).max(1000)).min(1).max(12),
    license: z.string().max(300).optional(),
    dataAsOf: z.string().max(100).optional(),
    limitations: z.array(z.string().max(1000)).max(10).default([]),
  })
  .strict();
export const starterDatasetSchema = z
  .object({
    label: z.string().min(1).max(200),
    sourceId: z.string().min(1),
    url: z.url(),
    columns: z
      .array(z.object({ key: z.string().max(120), label: z.string().max(120) }))
      .min(1)
      .max(15),
    description: z.string().max(1000),
  })
  .strict();
export const opportunitySchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/),
    revision: z.number().int().positive(),
    title: z.string().min(1).max(180),
    summary: z.string().min(1).max(1000),
    region: z.string().min(1).max(120),
    opportunityType: z.string().min(1).max(120),
    origin: z.enum(["published-offer", "build-invitation"]),
    who: z.string().min(1).max(700),
    actionLabel: z.string().min(1).max(100),
    expectedOutput: z.string().min(1).max(1000),
    deadline: z.iso.datetime().nullable(),
    validUntil: z.iso.datetime(),
    eligibility: z.array(z.string().max(1000)).max(12),
    constraints: z.array(z.string().max(1000)).max(12),
    hypotheses: z.array(z.string().max(1000)).max(12),
    sources: z.array(opportunitySourceSchema).min(1).max(8),
    steps: z
      .array(
        z.object({
          id: z.string().max(100),
          title: z.string().max(200),
          instruction: z.string().max(2000),
          evidenceRequired: z.string().max(500),
        }),
      )
      .min(1)
      .max(12),
    skills: z.array(z.string().max(120)).max(15),
    starter: z
      .object({
        kind: z.enum([
          "data-explorer",
          "application-workbook",
          "research-workbook",
        ]),
        datasets: z.array(starterDatasetSchema).max(4),
        questions: z.array(z.string().max(1000)).max(20),
        notes: z.array(z.string().max(1000)).max(15),
      })
      .strict(),
    discovery: z
      .object({
        recordIds: z.array(z.string().max(200)).max(30),
        observationIds: z.array(z.string().max(200)).max(30),
        reasoning: z.string().max(2000),
      })
      .strict(),
  })
  .strict();
export type Opportunity = z.infer<typeof opportunitySchema>;
export type OpportunitySource = z.infer<typeof opportunitySourceSchema>;
export interface OpportunityVerification {
  status: "verified" | "expired" | "unavailable" | "needs-review";
  checkedAt: string;
  reasons: string[];
  sources: Array<{
    id: string;
    url: string;
    status: "verified" | "unavailable" | "changed";
    checkedAt: string;
    contentHash?: string;
  }>;
}
export interface VerifiedOpportunity {
  opportunity: Opportunity;
  verification: OpportunityVerification;
}
export interface StarterContext {
  projectTitle?: string;
  projectDescription?: string;
  answers?: Record<string, string>;
}
export interface StarterArtifact {
  filename: string;
  mimeType: string;
  content: string;
  sha256: string;
  generatedAt: string;
  sourceIds: string[];
}
export const startActionSchema = z
  .object({
    opportunityId: z.string().min(1).max(100),
    projectId: z.string().max(200).optional(),
    projectTitle: z.string().trim().min(3).max(160).optional(),
    consent: z.literal(true),
  })
  .strict();
export const recordActionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("progress"),
      stepId: z.string().max(100),
      note: z.string().trim().min(20).max(2000),
    })
    .strict(),
  z
    .object({
      kind: z.literal("artifact"),
      url: z.url(),
      note: z.string().trim().min(20).max(2000),
    })
    .strict(),
  z
    .object({
      kind: z.literal("outcome"),
      outcome: z.string().min(3).max(120),
      note: z.string().trim().min(20).max(2000),
      evidenceUrl: z.url().optional(),
    })
    .strict(),
]);
export type RecordAction = z.infer<typeof recordActionSchema>;
export interface ActionJourney {
  id: string;
  ownerId: string;
  opportunityId: string;
  opportunityRevision: number;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  starter: { filename: string; sha256: string; generatedAt: string };
  events: Array<{
    id: string;
    kind: "progress" | "artifact" | "outcome";
    createdAt: string;
    note: string;
    stepId?: string;
    url?: string;
    outcome?: string;
    evidenceUrl?: string;
    actor?: "owner" | "agent";
    verification: "self-reported" | "reachable-link" | "operator-verified";
  }>;
}
export interface ActionScoreboard {
  verifiedOpportunities: number;
  buildersActivated: number;
  thingsCreated: number;
  realOutcomes: number;
  selfReportedOutcomes: number;
  definitions: Record<string, string>;
  measuredAt: string;
}

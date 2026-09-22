import { z } from "zod";

import {
  calendarDaySchema,
  publicUrlSchema,
  recordIdSchema,
} from "@/building/contracts";

export const INTELLIGENCE_VERSION = "1.0.0";
export const POLICY_VERSION = "discovery-1";
export const QUESTION_VERSION = "local-fit-1";
export const kindSchema = z.enum([
  "job",
  "event",
  "organization",
  "space",
  "ask",
  "exhibit",
  "output",
  "program",
  "procurement",
  "resource",
  "project",
]);
export type IntelligenceKind = z.infer<typeof kindSchema>;
export const evidenceSchema = z
  .object({
    sourceId: z.string().min(1).max(240),
    name: z.string().min(1).max(240),
    url: publicUrlSchema,
    observedAt: z.string().datetime().nullable(),
    state: z.enum(["observed", "declared", "derived", "inferred"]),
  })
  .strict();
export const relationSchema = z
  .object({
    predicate: z.enum([
      "hosted_by",
      "published_by",
      "located_at",
      "requests",
      "demonstrates",
    ]),
    targetId: z.string().min(1).max(300),
    evidenceUrl: publicUrlSchema,
  })
  .strict();
export const recordSchema = z
  .object({
    id: recordIdSchema,
    kind: kindSchema,
    domainId: z.string().min(1).max(300),
    version: z.string().regex(/^[a-f0-9]{64}$/u),
    title: z.string().min(1).max(300),
    summary: z.string().max(5000),
    organization: z.string().max(240).nullable(),
    location: z.string().max(300).nullable(),
    coordinates: z
      .object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      })
      .strict()
      .nullable(),
    startsOn: calendarDaySchema.nullable(),
    expiresOn: calendarDaySchema.nullable(),
    url: publicUrlSchema,
    actionUrl: publicUrlSchema.nullable(),
    evidence: z.array(evidenceSchema).min(1).max(12),
    relations: z.array(relationSchema).max(24),
    // All inputs are already-public domain projections. This is not a publication grant.
    visibility: z.literal("public"),
    requiresRevalidation: z.boolean(),
  })
  .strict();
export type IntelligenceRecord = z.infer<typeof recordSchema>;
export const coverageSchema = z
  .object({
    kind: kindSchema,
    status: z.enum(["available", "partial", "unavailable", "not_connected"]),
    count: z.number().int().min(0),
    detail: z.string().max(500),
  })
  .strict();
export type Coverage = z.infer<typeof coverageSchema>;
export interface Corpus {
  readonly records: readonly IntelligenceRecord[];
  readonly coverage: readonly Coverage[];
}
export const criteriaSchema = z
  .object({
    kinds: z.array(kindSchema).min(1).max(11).optional(),
    location: z.string().trim().min(1).max(120).optional(),
    dates: z
      .object({ from: calendarDaySchema, to: calendarDaySchema })
      .strict()
      .refine(
        (value) => value.from <= value.to,
        "Start date must not follow end date",
      )
      .optional(),
    within: z
      .object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        km: z.number().positive().max(500),
      })
      .strict()
      .optional(),
    excludedOrganizations: z
      .array(z.string().trim().min(1).max(240))
      .max(30)
      .default([]),
  })
  .strict();
export const discoverInputSchema = z
  .object({
    request: z.string().trim().min(2).max(1000),
    criteria: criteriaSchema.default({ excludedOrganizations: [] }),
    limit: z.number().int().min(1).max(20).default(8),
    // Required before sending the request to an external decision provider.
    allowExternalProcessing: z.boolean().default(false),
  })
  .strict();
export type DiscoveryInput = z.infer<typeof discoverInputSchema>;
export const judgmentSchema = z
  .object({
    recordId: recordIdSchema,
    recordVersion: z.string().regex(/^[a-f0-9]{64}$/u),
    stateHash: z.string().regex(/^[a-f0-9]{64}$/u),
    provider: z.enum(["baseline", "typesafe"]),
    model: z.string(),
    questionVersion: z.string(),
    evaluatedAt: z.string().datetime(),
    relevance: z.number().min(0).max(1).nullable(),
    actionable: z.number().min(0).max(1).nullable(),
    interruption: z.number().min(0).max(1).nullable(),
    calibration: z.literal("not_locally_validated"),
  })
  .strict();
export type Judgment = z.infer<typeof judgmentSchema>;
export const matchSchema = z
  .object({
    record: recordSchema,
    rankScore: z.number(),
    rankingMethod: z.enum(["baseline", "typesafe"]),
    scoreMeaning: z.literal("ranking_only_not_probability"),
    why: z.array(z.string()),
    gaps: z.array(z.string()),
    judgment: judgmentSchema,
    disposition: z.enum(["inspect", "review"]),
  })
  .strict();
export type DiscoveryMatch = z.infer<typeof matchSchema>;
export const discoveryOutputSchema = z
  .object({
    version: z.literal(INTELLIGENCE_VERSION),
    request: z.string(),
    queriedAt: z.string().datetime(),
    mode: z.enum(["baseline", "shadow", "typesafe", "fallback"]),
    policyVersion: z.string(),
    matches: z.array(matchSchema),
    coverage: z.array(coverageSchema),
    counts: z.object({
      scanned: z.number(),
      eligible: z.number(),
      candidates: z.number(),
      evaluated: z.number(),
      returned: z.number(),
    }),
    provider: z.object({
      calls: z.number().int().min(0).nullable(),
      inputTokens: z.number().int().min(0).nullable(),
      outputTokens: z.number().int().min(0).nullable(),
      latencyMs: z.number().min(0),
      accounting: z.enum([
        "not_called",
        "reported_usage",
        "unknown_after_failure",
      ]),
      failure: z.string().nullable(),
    }),
    boundaries: z.array(z.string()),
  })
  .strict();
export type DiscoveryOutput = z.infer<typeof discoveryOutputSchema>;
export interface PublicCorpusReader {
  read(now: Date): Promise<Corpus>;
  revalidate(
    record: IntelligenceRecord,
    now: Date,
  ): Promise<IntelligenceRecord | null>;
}
export interface JudgmentBatch {
  readonly judgments: readonly Judgment[];
  readonly calls: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly latencyMs: number;
}
export interface JudgmentProvider {
  readonly name: "typesafe";
  canProcess(record: IntelligenceRecord): boolean;
  judge(
    input: DiscoveryInput,
    candidates: readonly IntelligenceRecord[],
    now: Date,
  ): Promise<JudgmentBatch>;
}

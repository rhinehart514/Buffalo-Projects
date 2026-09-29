import { z } from "zod";

import { ONET_SOC_CODE } from "./occupations";

import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";

/**
 * The one contract every job reader must satisfy. Collectors, the 43North
 * board, and the description readers all produce records of this shape; the
 * published snapshot is parsed against it when it loads.
 */

export const OPPORTUNITY_KINDS = [
  "job",
  "internship",
  "apprenticeship",
  "civil_service_job",
  "civil_service_exam",
  "training",
  "contract",
  "temporary",
  "unknown",
] as const;
export const OpportunityKindSchema = z.enum(OPPORTUNITY_KINDS);
export type OpportunityKind = z.infer<typeof OpportunityKindSchema>;

export const SECTORS = [
  "education",
  "healthcare",
  "public_service",
  "arts_culture",
  "nonprofit_community",
  "finance_insurance",
  "professional_services",
  "technology",
  "manufacturing",
  "construction_trades",
  "energy_utilities",
  "logistics_transportation",
  "retail_hospitality_food",
  "media",
  "training_apprenticeship",
  "multi_sector_board",
  "unknown",
] as const;
export const SectorSchema = z.enum(SECTORS);
export type Sector = z.infer<typeof SectorSchema>;

export const SOURCE_TIERS = [
  "canonical-employer",
  "official-public",
  "official-program",
  "staffing-agency",
  "local-board",
  "secondary",
  "unknown",
] as const;
export const SourceTierSchema = z.enum(SOURCE_TIERS);
export type SourceTier = z.infer<typeof SourceTierSchema>;

/** `unknown` is a real value: never infer a mode the source did not state. */
export const WORK_MODES = ["onsite", "hybrid", "remote", "unknown"] as const;
export const WorkModeSchema = z.enum(WORK_MODES);
export type WorkMode = z.infer<typeof WorkModeSchema>;

export const EmploymentTypeSchema = z.enum([
  "full_time",
  "part_time",
  "temporary",
  "seasonal",
  "contract",
  "internship",
  "fellowship",
  "per_diem",
  "civil_service",
  "unknown",
]);
export type EmploymentType = z.infer<typeof EmploymentTypeSchema>;

export const FreshnessSchema = z.enum([
  "current",
  "stale",
  "expired",
  "unknown",
]);
export type Freshness = z.infer<typeof FreshnessSchema>;

export const ImageProvenanceSchema = z.enum([
  "employer",
  "official_careers_page",
  "official_ats",
  "source_page",
  "third_party",
  "unknown",
]);
export type ImageProvenance = z.infer<typeof ImageProvenanceSchema>;

export const ImageReviewStateSchema = z.enum([
  "unreviewed",
  "reviewed",
  "rejected",
  "unknown",
]);
export type ImageReviewState = z.infer<typeof ImageReviewStateSchema>;

export const CompensationProvenanceSchema = z.enum([
  "disclosed",
  "estimated",
  "unknown",
]);
export type CompensationProvenance = z.infer<
  typeof CompensationProvenanceSchema
>;

export const COMPENSATION_PERIODS = [
  "hour",
  "day",
  "week",
  "month",
  "year",
  "semester",
  "unknown",
] as const;
export const CompensationPeriodSchema = z.enum(COMPENSATION_PERIODS);
export type CompensationPeriod = z.infer<typeof CompensationPeriodSchema>;

export const AnnualizationStateSchema = z.enum([
  "disclosed",
  "estimated",
  "not_available",
]);
export const ImageReferenceSchema = z.strictObject({
  url: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  provenance: ImageProvenanceSchema,
  reviewState: ImageReviewStateSchema,
});
export type ImageReference = z.infer<typeof ImageReferenceSchema>;

export const NormalizedLocationSchema = z.strictObject({
  /** The source value, retained for auditability. */
  original: z.string().nullable(),
  display: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  region: z.string().nullable(),
  postalCode: z.string().nullable(),
  country: z.string().nullable(),
  workMode: WorkModeSchema,
  /** Coordinates are intentionally never geocoded during normalization. */
  latitude: z.null(),
  longitude: z.null(),
});
export type NormalizedLocation = z.infer<typeof NormalizedLocationSchema>;

export const CompensationSchema = z.strictObject({
  /** Trimmed source text or a supplied source description. */
  original: z.string().nullable(),
  currency: z.string().nullable(),
  min: z.number().nullable(),
  max: z.number().nullable(),
  period: CompensationPeriodSchema,
  provenance: CompensationProvenanceSchema,
  annualMin: z.number().nullable(),
  annualMax: z.number().nullable(),
  /** Conversion is marked estimated when a standard work-year factor is used. */
  annualization: AnnualizationStateSchema,
});
export type Compensation = z.infer<typeof CompensationSchema>;

export const JobSourceSchema = z.strictObject({
  sourceId: z.string(),
  id: z.string().optional(),
  organization: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  url: z.string().nullable().optional(),
  sourceTier: SourceTierSchema,
  sector: SectorSchema,
  geography: z.string().nullable(),
  platform: z.string().nullable(),
  image: ImageReferenceSchema,
  verifiedAt: z.string().nullable(),
  /** Optional human-facing aliases retained when a source supplies them. */
  name: z.string().nullable().optional(),
  sourceType: z.string().nullable().optional(),
  careersUrl: z.string().nullable().optional(),
});
export type JobSource = z.infer<typeof JobSourceSchema>;

export const JobPostingSchema = z.strictObject({
  id: z.string().nullable(),
  sourceId: z.string(),
  source: JobSourceSchema,
  externalId: z.string().nullable(),
  title: z.string().nullable(),
  employer: z.string().nullable(),
  canonicalTitle: z.string().nullable(),
  canonicalEmployer: z.string().nullable(),
  titleFingerprint: z.string().nullable(),
  employerFingerprint: z.string().nullable(),
  titleEmployerFingerprint: z.string().nullable(),
  duplicateClusteringKey: z.string(),
  url: z.string().nullable(),
  applicationUrl: z.string().nullable(),
  description: z.string().nullable(),
  location: NormalizedLocationSchema,
  compensation: CompensationSchema.nullable(),
  opportunityKind: OpportunityKindSchema,
  sector: SectorSchema,
  sourceTier: SourceTierSchema,
  workMode: WorkModeSchema,
  employmentType: EmploymentTypeSchema,
  freshness: FreshnessSchema,
  postedAt: z.string().nullable(),
  deadline: z.string().nullable(),
  image: ImageReferenceSchema,
  imageUrl: z.string().nullable(),
  imageSourceUrl: z.string().nullable(),
  imageProvenance: ImageProvenanceSchema,
  imageReviewState: ImageReviewStateSchema,
});
export type JobPosting = z.infer<typeof JobPostingSchema>;
export type NormalizedJobPosting = JobPosting;

// ━━━ Job facts ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const FACT_ORIGINS = ["source-field", "description"] as const;
export const PAY_PERIODS = ["hour", "day", "week", "month", "year"] as const;
export const DEGREE_REQUIREMENTS = [
  "required",
  "preferred",
  "not_required",
] as const;
export const FACT_WORK_MODES = ["onsite", "hybrid", "remote"] as const;
export const SENIORITY_LEVELS = [
  "intern",
  "entry",
  "mid",
  "senior",
  "lead",
  "executive",
] as const;
/** How a posting asks for a skill: required, preferred, or only mentioned in the duties. */
export const SKILL_REQUIREMENTS = [
  "required",
  "preferred",
  "mentioned",
] as const;

/**
 * One checked claim. `quote` is the exact posting text it was read from; a
 * source-field fact may have none when the hiring system gave only numbers.
 */
function fact<T extends z.ZodType>(value: T) {
  return z
    .strictObject({
      value,
      quote: z.string().min(1).nullable(),
      origin: z.enum(FACT_ORIGINS),
    })
    .refine((field) => field.origin === "source-field" || field.quote, {
      message: "a fact read from the description needs its quote",
    });
}

export const JobPaySchema = z
  .strictObject({
    min: z.number().nonnegative().nullable(),
    max: z.number().nonnegative().nullable(),
    period: z.enum(PAY_PERIODS),
    currency: z.string().length(3),
  })
  .refine(
    (pay) =>
      (pay.min !== null || pay.max !== null) &&
      (pay.min === null || pay.max === null || pay.min <= pay.max),
    { message: "pay needs a minimum or maximum, and min <= max" },
  );
export type JobPay = z.infer<typeof JobPaySchema>;

export const ExperienceSchema = z
  .strictObject({
    minYears: z.number().min(0).max(40),
    maxYears: z.number().min(0).max(40).nullable(),
  })
  .refine(
    (years) => years.maxYears === null || years.minYears <= years.maxYears,
  );
export type Experience = z.infer<typeof ExperienceSchema>;

/** A tag from `JOB_SKILL_VOCABULARY`, e.g. "python" or "forklift". */
export const SkillTagSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9 +#./&-]*$/);

export const JobSkillSchema = z.strictObject({
  value: SkillTagSchema,
  requirement: z.enum(SKILL_REQUIREMENTS),
  quote: z.string().min(1),
});
export type JobSkill = z.infer<typeof JobSkillSchema>;

/**
 * Filterable facts about one posting. A null field means the source does not
 * state it; it never means "no". Hiring-system fields win over the text.
 * Description facts are picked by Jev from spans code proposes, and every
 * value is parsed by code from its quote.
 */
export const JobFactsSchema = z.strictObject({
  /** sha256 of the description Markdown the description facts were read from. */
  descriptionHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
  pay: fact(JobPaySchema).nullable(),
  experience: fact(ExperienceSchema).nullable(),
  workMode: fact(z.enum(FACT_WORK_MODES)).nullable(),
  /** The last day to apply. */
  deadline: fact(z.iso.date()).nullable(),
  skills: z.array(JobSkillSchema),
});
export type JobFacts = z.infer<typeof JobFactsSchema>;

// ━━━ Job classifications ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Labels Jev chooses between: each fact enum plus "unstated", which is also
 * what a decision below its confidence gate publishes as.
 */
export const UNSTATED = "unstated" as const;
export const DEGREE_CLASSES = [...DEGREE_REQUIREMENTS, UNSTATED] as const;
export const WORK_MODE_CLASSES = [...FACT_WORK_MODES, UNSTATED] as const;
export const SENIORITY_CLASSES = [...SENIORITY_LEVELS, UNSTATED] as const;

/**
 * A typed Jev decision. `confidence` is Jev's calibrated confidence in its
 * own answer; `value` is that answer only when the confidence passed the gate
 * in `decisionGates.ts`, and "unstated" (or null for scores) otherwise.
 */
function decision<T extends z.ZodType>(value: T) {
  return z.strictObject({ value, confidence: z.number().min(0).max(1) });
}

/** An O*NET-SOC 2019 occupation (see `occupations.ts`). */
export const OccupationSchema = z.strictObject({
  /** e.g. "15-1252.00"; the first seven characters are the 2018 SOC code. */
  code: z.string().regex(ONET_SOC_CODE),
  title: z.string().min(1),
});
export type Occupation = z.infer<typeof OccupationSchema>;

/**
 * Classifications Jev made from the posting. They are decisions, not facts:
 * no quote backs them, and a quote-backed fact always wins over them. A null
 * field was never asked (degree and work mode need a description; occupation
 * needs a title that matches some O*NET title).
 */
export const JobClassificationsSchema = z.strictObject({
  degree: decision(z.enum(DEGREE_CLASSES)).nullable(),
  workMode: decision(z.enum(WORK_MODE_CLASSES)).nullable(),
  seniority: decision(z.enum(SENIORITY_CLASSES)).nullable(),
  /** 0 (unrelated) to 1 (core work for people building projects, companies, or tech). */
  builderFit: decision(z.number().min(0).max(1).nullable()).nullable(),
  /**
   * Null value: Jev chose none of the proposed occupations, or its choice
   * fell below the gate. The default lets the committed snapshot, written
   * before occupations existed, parse until the next refresh writes the
   * field; remove it then.
   */
  occupation: decision(OccupationSchema.nullable()).nullable().default(null),
});
export type JobClassifications = z.infer<typeof JobClassificationsSchema>;

// ━━━ Published snapshot ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const JOBS_SNAPSHOT_SCHEMA_VERSION = 4 as const;

export const JobEvidenceBasisSchema = z.enum([
  "source-reported",
  "checked-at-source",
  "retained-after-failure",
]);
export const PublishedJobSchema = JobPostingSchema.extend({
  checkedAt: z.string(),
  evidenceBasis: JobEvidenceBasisSchema,
  facts: JobFactsSchema,
  classified: JobClassificationsSchema,
});
export type PublishedJob = z.infer<typeof PublishedJobSchema>;

export const JobSourceRunSchema = SourceLedgerRunSchema;
export type JobSourceRun = z.infer<typeof JobSourceRunSchema>;

export const JobsSnapshotCoverageSchema = z.strictObject({
  activePostingCount: z.number().int().nonnegative(),
  sourceReportedPostingCount: z.number().int().nonnegative(),
  checkedPostingCount: z.number().int().nonnegative(),
  retainedPostingCount: z.number().int().nonnegative(),
  sourceCount: z.number().int().nonnegative(),
  healthySourceCount: z.number().int().nonnegative(),
  retainedSourceCount: z.number().int().nonnegative(),
  failedSourceCount: z.number().int().nonnegative(),
});
export type JobsSnapshotCoverage = z.infer<typeof JobsSnapshotCoverageSchema>;

export const PublishedJobsSnapshotSchema = z.strictObject({
  schemaVersion: z.literal(JOBS_SNAPSHOT_SCHEMA_VERSION),
  generatedAt: z.string(),
  jobs: z.array(PublishedJobSchema),
  coverage: JobsSnapshotCoverageSchema,
  sourceRuns: z.array(JobSourceRunSchema),
});
export type PublishedJobsSnapshot = z.infer<typeof PublishedJobsSnapshotSchema>;

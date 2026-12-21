import {
  EMPLOYMENT_TYPES,
  OPPORTUNITY_KINDS,
  SECTORS,
  SOURCE_TIERS,
  WORK_MODES,
  COMPENSATION_PERIODS,
  SENIORITY_LEVELS,
} from "@buffalo/schema";
export {
  OPPORTUNITY_KINDS,
  SECTORS,
  SOURCE_TIERS,
  WORK_MODES,
  COMPENSATION_PERIODS,
  SENIORITY_LEVELS,
};
import { FACT_ORIGINS, JOB_SHIFTS, JobPaySchema } from "@buffalo/schema";
import { z } from "zod";

import { ONET_SOC_CODE } from "./occupations";

import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";

/**
 * The one contract every job reader must satisfy. Collectors, the 43North
 * board, and the description readers all produce records of this shape; the
 * published snapshot is parsed against it when it loads.
 */

export const OpportunityKindSchema = z.enum(OPPORTUNITY_KINDS);
export type OpportunityKind = z.infer<typeof OpportunityKindSchema>;

export const SectorSchema = z.enum(SECTORS);
export type Sector = z.infer<typeof SectorSchema>;

export const SourceTierSchema = z.enum(SOURCE_TIERS);
export type SourceTier = z.infer<typeof SourceTierSchema>;

/** `unknown` is a real value: never infer a mode the source did not state. */

export const WorkModeSchema = z.enum(WORK_MODES);
export type WorkMode = z.infer<typeof WorkModeSchema>;

export const EmploymentTypeSchema = z.enum(EMPLOYMENT_TYPES);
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

export const DEGREE_REQUIREMENTS = [
  "required",
  "preferred",
  "not_required",
] as const;
export const FACT_WORK_MODES = ["onsite", "hybrid", "remote"] as const;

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

/** Employment types a posting can state; "unknown" and "civil_service" are not statements. */
export const STATED_EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "temporary",
  "seasonal",
  "contract",
  "internship",
  "fellowship",
  "per_diem",
] as const;

/** "2nd shift" is evening, "3rd shift" and "overnight" are night. */
export const SHIFTS = JOB_SHIFTS;

/** Licenses and certifications a posting can require. */
export const LICENSES = [
  "rn",
  "lpn",
  "np",
  "cna",
  "hha",
  "cdl",
  "drivers_license",
  "teaching_certification",
  "bls",
  "acls",
  "pals",
  "cpr",
  "emt",
  "paramedic",
  "pharmacist",
  "pharmacy_technician",
  "physician",
  "physician_assistant",
  "social_work",
  "mental_health",
  "physical_therapist",
  "occupational_therapist",
  "speech_language",
  "respiratory_therapist",
  "radiologic_technologist",
  "cpa",
  "professional_engineer",
  "security_guard",
  "forklift",
  "food_safety",
  "attorney",
  "insurance_license",
  "finra",
  "medical_technologist",
] as const;

export const DEGREE_LEVELS = [
  "high_school",
  "associate",
  "bachelor",
  "master",
  "doctorate",
] as const;

export const BENEFITS = [
  "health",
  "dental",
  "vision",
  "retirement",
  "pto",
  "tuition",
  "life_insurance",
  "disability",
  "parental_leave",
] as const;

export const HoursPerWeekSchema = z
  .strictObject({
    min: z.number().positive().max(80),
    max: z.number().positive().max(80),
  })
  .refine((hours) => hours.min <= hours.max);

export const SignOnBonusSchema = z.strictObject({
  amount: z.number().positive().max(100_000),
  currency: z.literal("USD"),
  /** "Up to $10,000": the most the posting offers. */
  upTo: z.boolean(),
});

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
  // Statements code reads from the posting text (`postingStatements.ts`),
  // each with its quote. Defaults admit snapshots written before them.
  employmentType: fact(z.enum(STATED_EMPLOYMENT_TYPES))
    .nullable()
    .default(null),
  /** Shifts the job works: "3rd shift", "Shift: Nights", "must be able to work weekends". */
  shifts: z.array(fact(z.enum(SHIFTS))).default([]),
  hoursPerWeek: fact(HoursPerWeekSchema).nullable().default(null),
  /** Licenses and certifications the posting requires, never ones it prefers. */
  licenses: z.array(fact(z.enum(LICENSES))).default([]),
  /** The posting says it is entry level or needs no experience. */
  entryLevel: fact(z.literal(true)).nullable().default(null),
  /** The least degree the posting requires, when experience cannot replace it. */
  requiredDegree: fact(z.enum(DEGREE_LEVELS)).nullable().default(null),
  /** True: a union or bargaining-unit position. False: stated non-union. */
  union: fact(z.boolean()).nullable().default(null),
  /** Benefits the posting lists as offered. */
  benefits: z.array(fact(z.enum(BENEFITS))).default([]),
  signOnBonus: fact(SignOnBonusSchema).nullable().default(null),
});
export type JobFacts = z.infer<typeof JobFactsSchema>;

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
   * Null value: Jev chose no proposed occupation, or its choice fell below
   * the gate. Default null also admits historical snapshots without this field.
   */
  occupation: decision(OccupationSchema.nullable()).nullable().default(null),
});
export type JobClassifications = z.infer<typeof JobClassificationsSchema>;

export const JOBS_SNAPSHOT_SCHEMA_VERSION = 4 as const;

export const JobEvidenceBasisSchema = z.enum([
  "source-reported",
  "checked-at-source",
  "retained-after-failure",
]);
/**
 * What an Organization itself said about an opening (ADR 0006): that its own
 * team posted it, or corrected pay, place or a note on a role a source listed.
 * Read from Organizations at read time and never stored in a source snapshot.
 */
export const JobOrganizationRecordSchema = z.strictObject({
  organizationId: z.string().min(1),
  organizationName: z.string().min(1),
  /** The Organization's own team posted this opening; no source listed it. */
  posted: z.boolean(),
  /** When the Organization last said it. */
  statedAt: z.string(),
  /** The pay shown is the Organization's own statement, not the source's. */
  payStated: z.boolean(),
  /** Where the Organization says it is, in its words. */
  location: z.string().nullable(),
  /** A line the Organization put beside the opening. */
  note: z.string().nullable(),
  /** The Organization closed the opening; set only on a closed record. */
  closedAt: z.string().nullable(),
  /** A source also lists this role; its link, kept as a fallback. */
  alsoListedAt: z.string().nullable(),
  /** Where applications go when the Organization takes them by email or phone. */
  applyEmail: z.string().nullable(),
  applyPhone: z.string().nullable(),
});
export type JobOrganizationRecord = z.infer<typeof JobOrganizationRecordSchema>;

export const PublishedJobSchema = JobPostingSchema.extend({
  checkedAt: z.string(),
  evidenceBasis: JobEvidenceBasisSchema,
  facts: JobFactsSchema,
  classified: JobClassificationsSchema,
  organizationRecord: JobOrganizationRecordSchema.optional(),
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

import { z } from "zod";

import {
  CompensationSchema,
  DEGREE_REQUIREMENTS,
  FACT_WORK_MODES,
  SENIORITY_LEVELS,
  SKILL_REQUIREMENTS,
  EmploymentTypeSchema,
  FreshnessSchema,
  ImageProvenanceSchema,
  JobFactsSchema,
  JobSourceSchema,
  OpportunityKindSchema,
  SectorSchema,
  SkillTagSchema,
  SourceTierSchema,
  WorkModeSchema,
} from "./schema";

/**
 * The job record Buffalo Projects serves (the jobs API, the jobs MCP, and
 * /schemas/job.json). Built from the snapshot schema's own fields, so an enum
 * or fact shape changed there changes the public contract too. Objects are
 * open (`z.object`), so an added field is not a breaking change; the fact
 * objects stay closed because the snapshot schema defines them strictly.
 */
export const PublicJobLocationSchema = z.object({
  display: z.string().nullable(),
  city: z.string().nullable(),
  region: z.string().nullable(),
  country: z.string().nullable(),
  workMode: WorkModeSchema,
});

const compensation = CompensationSchema.shape;

export const PublicCompensationSchema = z
  .object({
    ...compensation,
    original: compensation.original.describe(
      "The source's own pay wording, when it has any.",
    ),
    provenance: compensation.provenance.describe(
      "disclosed: the source's pay field or the employer's posting states it as the employer's pay, and only then are min and max set. estimated: the source or its wording calls it an estimate; it is not the offer, so min and max are null and only `original` remains. unknown: no pay, or pay that cannot be attributed, so min and max are null and only `original` remains. Commission, average, OTE, bonus or tip figures are never published as min and max. Estimates made by job boards are never published.",
    ),
    annualMin: compensation.annualMin.describe(
      "min as a yearly figure, rounded to cents (2080 hours, 260 days, 52 weeks, 12 months or 2 semesters a year).",
    ),
    annualMax: compensation.annualMax.describe(
      "max as a yearly figure, rounded to cents.",
    ),
    annualization: compensation.annualization.describe(
      "disclosed when the source states yearly pay; estimated when a standard work year converted it; not_available otherwise.",
    ),
  })
  .describe(
    "Pay from the source's structured pay field. Pay found only in the description text is in facts.pay with origin description and the quote that states it.",
  );

const {
  pay,
  experience,
  workMode,
  deadline,
  shifts,
  hoursPerWeek,
  licenses,
  entryLevel,
  benefits,
  signOnBonus,
} = JobFactsSchema.shape;

/**
 * The posting statements published (`PUBLISHED_STATEMENTS`). Gated ones are
 * left out rather than served as null, which would read as "not stated".
 */
export const PUBLIC_STATEMENT_FIELDS = [
  "shifts",
  "hoursPerWeek",
  "licenses",
  "entryLevel",
  "benefits",
  "signOnBonus",
] as const;

export const PublicJobFactsSchema = z
  .object({
    pay,
    experience,
    workMode,
    deadline,
    skills: z.array(
      z.object({
        value: SkillTagSchema,
        requirement: z.enum(SKILL_REQUIREMENTS),
      }),
    ),
    shifts: shifts.describe(
      'Shifts the posting says the job works: day, evening ("2nd shift"), night ("3rd shift", overnight), weekend, rotating, on_call. A shift differential is not a shift.',
    ),
    hoursPerWeek: hoursPerWeek.describe(
      "Hours per week the posting states for this job.",
    ),
    licenses: licenses.describe(
      "Licenses and certifications the posting requires (rn, lpn, cdl, drivers_license, bls, …). Preferred ones are left out.",
    ),
    entryLevel: entryLevel.describe(
      "Present when the posting says it is entry level or that no experience is required.",
    ),
    benefits: benefits.describe("Benefits the posting lists as offered."),
    signOnBonus: signOnBonus.describe(
      "A sign-on bonus, only when the posting states the amount.",
    ),
  })
  .describe(
    "Facts read from the posting, each with the quote that states it. Null means the posting does not say, never no.",
  );

function attributed<const T extends readonly [string, ...string[]]>(values: T) {
  return z
    .object({
      value: z.enum(values),
      basis: z.enum(["posting", "classified"]),
      confidence: z.number().min(0).max(1).nullable(),
    })
    .nullable();
}

export const PublicJobAttributesSchema = z
  .object({
    workMode: attributed(FACT_WORK_MODES),
    degree: attributed(DEGREE_REQUIREMENTS),
    seniority: attributed(SENIORITY_LEVELS),
    builderFit: z.number().min(0).max(1).nullable(),
  })
  .describe(
    'Values filters use. basis "posting" is stated in the posting or its hiring system; "classified" is a Jev decision that passed its confidence gate, with that confidence. Null means neither says.',
  );

const PublicImageSchema = z.object({
  url: z.string(),
  sourceUrl: z.string().nullable(),
  provenance: ImageProvenanceSchema,
  reviewState: z.literal("reviewed"),
});

const publicUrl = z.string().nullable();

export const PublicJobSourceSchema = z.object({
  id: z.string(),
  sourceId: JobSourceSchema.shape.sourceId,
  organization: JobSourceSchema.shape.organization,
  sourceUrl: publicUrl,
  sourceTier: SourceTierSchema,
  sector: SectorSchema,
  geography: z.string().nullable(),
  platform: JobSourceSchema.shape.platform,
  sourceType: JobSourceSchema.shape.sourceType,
  careersUrl: publicUrl,
  verifiedAt: JobSourceSchema.shape.verifiedAt,
});

export const PublicJobOrganizationRecordSchema = z
  .object({
    organizationName: z.string(),
    posted: z
      .boolean()
      .describe(
        "True when the Organization's own team posted this opening; no source listed it.",
      ),
    statedAt: z
      .string()
      .describe("When the Organization last said this about the opening."),
    payStated: z
      .boolean()
      .describe(
        "True when `compensation` is the Organization's own statement, shown as it typed it.",
      ),
    location: z.string().nullable(),
    note: z.string().nullable(),
    alsoListedAt: z
      .string()
      .nullable()
      .describe("A source also lists this role; its link, kept as a fallback."),
    applyEmail: z
      .string()
      .nullable()
      .describe(
        "The address the employer takes applications at. Buffalo Projects never receives them.",
      ),
    applyPhone: z
      .string()
      .nullable()
      .describe("The number the employer asks applicants to call."),
  })
  .describe(
    "What the employer itself said about this opening on Buffalo Projects: it posted the role, or corrected its pay or place, or added a note. Absent when only a source speaks.",
  );

export const PublicJobSchema = z
  .object({
    id: z.string().nullable(),
    externalId: z.string().nullable(),
    sourceId: z.string(),
    title: z.string().nullable(),
    employer: z.string().nullable(),
    opportunityKind: OpportunityKindSchema,
    sector: SectorSchema,
    workMode: WorkModeSchema,
    employmentType: EmploymentTypeSchema,
    sourceTier: SourceTierSchema,
    freshness: FreshnessSchema.describe(
      "Always current in published records: stale and expired openings, and any job whose checkedAt is more than 14 days old, are removed rather than labeled. Use checkedAt for how recently the job was confirmed.",
    ),
    checkedAt: z
      .string()
      .describe(
        "When Buffalo Projects last read this job from its source: the time of the source scan that listed it. A job kept after its source's scan failed keeps its last successful scan time.",
      ),
    firstSeenAt: z
      .string()
      .describe(
        "When the opening first appeared in the Buffalo Projects index, whatever the source's postedAt says.",
      ),
    postedAt: z.string().nullable(),
    deadline: z.string().nullable(),
    url: publicUrl,
    sourceUrl: publicUrl,
    applicationUrl: z
      .string()
      .nullable()
      .describe("The employer's canonical application page."),
    pagePath: z
      .string()
      .describe("The opening's page on buffaloprojects.com, as a path."),
    location: PublicJobLocationSchema,
    compensation: PublicCompensationSchema,
    facts: PublicJobFactsSchema,
    attributes: PublicJobAttributesSchema,
    image: PublicImageSchema.nullable(),
    source: PublicJobSourceSchema,
    organizationRecord: PublicJobOrganizationRecordSchema.optional(),
  })
  .meta({
    title: "Buffalo Projects published job",
    description:
      "An active Western New York opening from a credited public source. The employer's application page remains authoritative.",
  });

export type PublicJob = z.infer<typeof PublicJobSchema>;

import { z } from "zod";

import {
  CompensationSchema,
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

export const PublicCompensationSchema = z
  .object(CompensationSchema.shape)
  .describe(
    "Pay as the source states it. Numbers are trustworthy only when provenance is disclosed.",
  );

const { pay, degree, experience, workMode, seniority } = JobFactsSchema.shape;

export const PublicJobFactsSchema = z
  .object({
    pay,
    degree,
    experience,
    workMode,
    seniority,
    skills: z.array(SkillTagSchema),
  })
  .describe(
    "Facts read from the posting, each with the quote that states it. Null means the posting does not say, never no.",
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
    freshness: FreshnessSchema,
    checkedAt: z
      .string()
      .describe("When Buffalo Projects last confirmed the source."),
    postedAt: z.string().nullable(),
    deadline: z.string().nullable(),
    url: publicUrl,
    sourceUrl: publicUrl,
    applicationUrl: z
      .string()
      .nullable()
      .describe("The employer's canonical application page."),
    location: PublicJobLocationSchema,
    compensation: PublicCompensationSchema,
    facts: PublicJobFactsSchema,
    image: PublicImageSchema.nullable(),
    source: PublicJobSourceSchema,
  })
  .meta({
    title: "Buffalo Projects published job",
    description:
      "An active Western New York opening from a credited public source. The employer's application page remains authoritative.",
  });

export type PublicJob = z.infer<typeof PublicJobSchema>;

import { z } from "zod";

export const JOB_DESCRIPTIONS_SCHEMA_VERSION = 1 as const;

const JobDescriptionSchema = z.strictObject({
  id: z.string(),
  /** Markdown. */
  text: z.string().min(1),
});
export type JobDescription = z.infer<typeof JobDescriptionSchema>;

/**
 * Full posting text for each published job, kept apart from the jobs snapshot
 * so only a job's own page loads it.
 */
export const JobDescriptionsSchema = z.strictObject({
  schemaVersion: z.literal(JOB_DESCRIPTIONS_SCHEMA_VERSION),
  generatedAt: z.string(),
  descriptions: z.array(JobDescriptionSchema),
});
export type JobDescriptions = z.infer<typeof JobDescriptionsSchema>;

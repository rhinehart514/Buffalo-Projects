import { z } from "zod";

/**
 * The wire shape of `/api/builder/opportunities`. Kept apart from the matcher
 * so the client can decode responses without bundling the jobs snapshot.
 */
export const jobMatchSchema = z.object({
  /** `null` for the introduction itself. */
  projectId: z.string().nullable(),
  projectTitle: z.string(),
  jobTitle: z.string(),
  employer: z.string(),
  location: z.string(),
  kind: z.string(),
  path: z.string().startsWith("/jobs/"),
  /** The shared words, so the card can say why it is here. */
  because: z.array(z.string()),
});
export type JobMatch = z.infer<typeof jobMatchSchema>;

export const opportunitiesResponseSchema = z.object({
  matches: z.array(jobMatchSchema),
  openings: z.number().int().nonnegative(),
});
export type Opportunities = z.infer<typeof opportunitiesResponseSchema>;

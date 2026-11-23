import { z } from "zod";

/**
 * The Stages a public search can match: the Grid's, read from evidence.
 * Used and Paid rest on the owner's own Results and opens, which never
 * leave the owner, so no public read can show them.
 */
export const DISCOVERY_PROJECT_STAGES = ["idea", "building", "live"] as const;
export type DiscoveryProjectStage = (typeof DISCOVERY_PROJECT_STAGES)[number];

export const projectStageSchema = z.enum(DISCOVERY_PROJECT_STAGES);

export const searchBuildersInputSchema = z.object({
  query: z.string().optional(),
  skills: z.array(z.string()).optional(),
  graduationYear: z.number().int().optional(),
  location: z.string().optional(),
  school: z.string().optional(),
  projectStage: z.array(projectStageSchema).optional(),
  evidenceTypes: z.array(z.string()).optional(),
  minVouches: z.number().int().positive().optional(),
  minProjects: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
});

export const savedSearchFiltersSchema = searchBuildersInputSchema.omit({
  offset: true,
});

export type SavedSearchFilters = z.infer<typeof savedSearchFiltersSchema>;

/**
 * Saved searches stored before the typed stages were retired still say
 * launched or scaling; they read as live rather than losing every filter.
 */
export const storedSavedSearchFiltersSchema = savedSearchFiltersSchema.extend({
  projectStage: z
    .array(
      z.union([
        projectStageSchema,
        z
          .enum(["launched", "scaling"])
          .transform((): DiscoveryProjectStage => "live"),
      ]),
    )
    .optional(),
});

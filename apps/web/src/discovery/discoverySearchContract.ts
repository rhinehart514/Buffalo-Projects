import { z } from "zod";

export const DISCOVERY_PROJECT_STAGES = [
  "idea",
  "building",
  "launched",
  "scaling",
] as const;
export const projectStageSchema = z.enum(DISCOVERY_PROJECT_STAGES);
export type DiscoveryProjectStage = z.infer<typeof projectStageSchema>;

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

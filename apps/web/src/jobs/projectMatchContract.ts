import { z } from "zod";

import { ownSkillsViewSchema } from "@/projects/skills";

/**
 * The wire shape of `/api/builder/opportunities`. Kept apart from the matcher
 * so the client can decode responses without bundling the jobs snapshot.
 */
export const jobMatchSchema = z.object({
  /** `null` for the introduction itself. */
  projectId: z.string().nullable(),
  projectTitle: z.string(),
  /** The repository that Project names as its evidence, as `owner/name`. */
  projectRepo: z.string().nullable().optional(),
  jobTitle: z.string(),
  employer: z.string(),
  location: z.string(),
  kind: z.string(),
  path: z.string().startsWith("/jobs/"),
  /** The shared words, so the card can say why it is here. */
  because: z.array(z.string()),
});
export type JobMatch = z.infer<typeof jobMatchSchema>;

const requirementSchema = z.enum(["required", "preferred", "mentioned"]);

/** One Skill both sides name: the posting's quote and the Builder's own line. */
export const skillRequirementMatchSchema = z.object({
  skill: z.string(),
  label: z.string(),
  requirement: requirementSchema,
  /** Exact text from the published posting. */
  postingQuote: z.string().min(1),
  /** Exact line from the Builder's own WorkEntry. */
  work: z.object({
    line: z.string().min(1),
    entryId: z.string(),
    projectId: z.string().nullable(),
    occurredAt: z.string(),
  }),
  vouched: z.boolean(),
});
export type SkillRequirementMatch = z.infer<typeof skillRequirementMatchSchema>;

/** A Skill requirement the posting states that the Builder's work doesn't show. */
export const unmetRequirementSchema = z.object({
  skill: z.string(),
  label: z.string(),
  requirement: requirementSchema,
  postingQuote: z.string().min(1),
});
export type UnmetRequirement = z.infer<typeof unmetRequirementSchema>;

/**
 * An Opening that asks for a Skill the Builder has shown. It exists only when
 * both quotes exist. Credentials the posting requires are listed plainly:
 * work cannot show them. Buffalo Projects never applies; `applicationUrl`
 * opens the employer's own application.
 */
export const skillJobMatchSchema = z.object({
  jobId: z.string(),
  jobTitle: z.string(),
  employer: z.string(),
  location: z.string(),
  kind: z.string(),
  path: z.string().startsWith("/jobs/"),
  applicationUrl: z.string().nullable(),
  /** When Buffalo Projects last obtained the posting's source evidence. */
  checkedAt: z.string().nullable(),
  skills: z.array(skillRequirementMatchSchema).min(1),
  credentials: z.array(unmetRequirementSchema),
  notShownYet: z.array(unmetRequirementSchema),
});
export type SkillJobMatch = z.infer<typeof skillJobMatchSchema>;

/** "One step away": a Skill many Openings ask for, adjacent to the Builder's work. */
export const reachableSkillSchema = z.object({
  skill: z.string(),
  label: z.string(),
  /** Published Openings that tag this Skill. */
  openings: z.number().int().nonnegative(),
  /** The Builder's Skill these Openings most often ask for alongside it. */
  alongside: z
    .object({
      skill: z.string(),
      label: z.string(),
      openings: z.number().int().nonnegative(),
    })
    .nullable(),
  /** Set when one of the Builder's Projects lists this Skill. */
  project: z.object({ id: z.string(), title: z.string() }).nullable(),
  /** What evidence to add, in one sentence. */
  suggestion: z.string(),
});
export type ReachableSkill = z.infer<typeof reachableSkillSchema>;

export const opportunitiesResponseSchema = z.object({
  /** Word overlap between Projects and job titles. */
  matches: z.array(jobMatchSchema),
  openings: z.number().int().nonnegative(),
  /** Openings matched on Shown skills, with both quotes. */
  skillMatches: z.array(skillJobMatchSchema),
  reachable: z.array(reachableSkillSchema),
  /** Shown skills the matcher read; 0 means skill matches can't exist yet. */
  shownSkills: z.number().int().nonnegative(),
  /** Authenticated profile loads reuse the same computation. */
  skills: ownSkillsViewSchema.nullable().optional(),
});
export type Opportunities = z.infer<typeof opportunitiesResponseSchema>;

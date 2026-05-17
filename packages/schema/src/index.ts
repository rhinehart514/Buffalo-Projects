import { z } from "zod";

export const projectCategorySchema = z.enum([
  "software",
  "startup",
  "design",
  "research",
  "ai-workflow",
  "business",
  "community",
  "indie",
  "open-source",
  "creative",
  "small-business",
  "food-bev",
  "retail",
  "services",
  "nonprofit",
  "other",
]);

export const projectStageSchema = z.enum([
  "idea",
  "research",
  "planning",
  "building",
  "testing",
  "launching",
  "scaling",
]);

export const projectPrivacySchema = z.enum([
  "private",
  "link",
  "public",
  "encrypted",
]);

export const projectRoleSchema = z.enum([
  "lead",
  "developer",
  "designer",
  "business",
  "other",
]);

export const skillEvidenceSchema = z.object({
  skill: z.string().min(1),
  evidence: z.string().min(1),
  source: z
    .enum(["manual", "github", "milestone", "vouch", "metric"])
    .optional(),
});

export const evidenceBindingsSchema = z.object({
  githubRepo: z.string().optional(),
  squareCatalogCategory: z.string().optional(),
  instagramHandle: z.string().optional(),
  substackUrl: z.string().url().optional(),
  customUrls: z.array(z.string().url()).optional(),
});

export const projectSchema = z.object({
  id: z.string().min(1),
  builderId: z.string().min(1),
  slug: z.string().optional(),
  title: z.string().min(1),
  description: z.string().default(""),
  privacy: projectPrivacySchema.default("private"),
  stage: projectStageSchema.optional(),
  category: projectCategorySchema.optional(),
  primarySkills: z.array(z.string().min(1)).optional(),
  currentAsk: z.string().optional(),
  proofStatements: z.array(z.string().min(1)).optional(),
  skillEvidence: z.array(skillEvidenceSchema).optional(),
  projectUrl: z.string().url().optional(),
  githubRepoUrl: z.string().url().optional(),
  coverImageUrl: z.string().url().optional(),
  metricLabel: z.string().optional(),
  metricValue: z.string().optional(),
  evidenceBindings: evidenceBindingsSchema.optional(),
  createdAt: z.coerce.date(),
  lastActiveAt: z.coerce.date(),
});

export const profileSchema = z.object({
  id: z.string().min(1),
  handle: z.string().min(2),
  name: z.string().min(1),
  oneLiner: z.string().optional(),
  bio: z.string().optional(),
  school: z.string().optional(),
  major: z.string().optional(),
  gradYear: z.string().optional(),
  avatarUrl: z.string().url().optional(),
});

export const vouchSchema = z.object({
  id: z.string().min(1),
  builderId: z.string().min(1),
  projectId: z.string().optional(),
  authorName: z.string().min(1),
  authorRole: z.string().optional(),
  text: z.string().min(1),
  completedAt: z.coerce.date().optional(),
});

export type ProjectCategory = z.infer<typeof projectCategorySchema>;
export type ProjectStage = z.infer<typeof projectStageSchema>;
export type ProjectPrivacy = z.infer<typeof projectPrivacySchema>;
export type ProjectRole = z.infer<typeof projectRoleSchema>;
export type SkillEvidence = z.infer<typeof skillEvidenceSchema>;
export type EvidenceBindings = z.infer<typeof evidenceBindingsSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Vouch = z.infer<typeof vouchSchema>;

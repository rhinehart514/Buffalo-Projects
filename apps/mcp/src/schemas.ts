import { z } from "zod";

export const templateTypeSchema = z.enum([
  "engineering",
  "lab",
  "business-case",
  "creative",
  "community",
  "hackathon",
  "generic",
]);

export const inlineProjectInputSchema = z.object({
  project: z.record(z.string(), z.unknown()).optional(),
  markdown: z.string().optional(),
});

export const draftProjectInputSchema = z.object({
  description: z.string().min(1),
  templateType: templateTypeSchema.optional(),
  context: z.string().optional(),
  builderId: z.string().optional(),
});

export const suggestEvidenceInputSchema = inlineProjectInputSchema.extend({
  context: z.string().optional(),
});

export const previewWorkEntryInputSchema = z.object({
  markdown: z.string().min(1),
  title: z.string().min(1),
  note: z.string().optional(),
  date: z.string().optional(),
});

export const hostedReadInputSchema = z.object({
  baseUrl: z.string().url().optional(),
  token: z.string().optional(),
});

export const authStatusInputSchema = hostedReadInputSchema.extend({
  verify: z.boolean().optional(),
});

export const getProjectInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1),
});

export const matchTargetsInputSchema = hostedReadInputSchema.extend({
  tags: z.string().min(1).optional(),
  stage: z.enum(["student", "early-founder", "any"]).optional(),
  geography: z.enum(["wny-local", "ny-state", "national"]).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

export const matchPacketInputSchema = hostedReadInputSchema.extend({
  limit: z.number().int().min(1).max(50).optional(),
});

export const submitMatchesInputSchema = hostedReadInputSchema.extend({
  assessments: z
    .array(
      z.object({
        opportunityId: z.string().min(1),
        why: z.array(z.string().min(1)).min(1).max(8),
        fit: z.enum(["strong", "partial", "stretch"]).optional(),
        caveat: z.string().max(280).optional(),
      }),
    )
    .min(1)
    .max(25),
});

export const saveWorkInputSchema = hostedReadInputSchema.extend({
  title: z.string().min(1).max(200),
  note: z.string().max(4000).optional(),
  projectId: z.string().min(1).optional(),
  sourceUrl: z.string().url().optional(),
  operationId: z.string().min(1).optional(),
  visibility: z.enum(["private", "public"]).optional(),
});

export const listWorkInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1).optional(),
  source: z.enum(["manual", "github", "mcp", "cli", "agent"]).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export const workSummaryInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1).optional(),
  days: z.number().int().min(1).max(90).optional(),
});

export const requestVouchInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1).optional(),
  note: z.string().max(200).optional(),
  expiresInDays: z.number().int().min(1).max(90).optional(),
});

export const scanRepoInputSchema = hostedReadInputSchema.extend({
  cwd: z.string().optional(),
  sinceDays: z.number().int().positive().optional(),
  maxCandidates: z.number().int().positive().optional(),
  ignoreKeys: z.array(z.string()).optional(),
});

export const findProjectsInputSchema = hostedReadInputSchema.extend({
  roots: z.array(z.string().min(1)).min(1).max(12).optional(),
  sinceDays: z.number().int().positive().optional(),
  maxCandidatesPerRoot: z.number().int().positive().optional(),
  maxCandidates: z.number().int().positive().max(100).optional(),
  ignoreKeys: z.array(z.string()).optional(),
});

export const previewProjectWritesInputSchema = z.object({
  projects: z
    .array(
      z.object({
        title: z.string().min(1).max(500),
        description: z.string().max(2000).optional(),
        primarySkills: z.array(z.string()).optional(),
        githubRepoUrl: z.string().url().optional(),
        evidenceUrls: z.array(z.string().url()).optional(),
        sourceKey: z.string().optional(),
      }),
    )
    .min(1)
    .max(25),
});

export const ignoreProjectsInputSchema = hostedReadInputSchema.extend({
  keys: z.array(z.string().min(1)).min(1).max(100),
});

export const refreshProjectsInputSchema = findProjectsInputSchema.extend({
  projectId: z.string().min(1).optional(),
});

export const buildResumeBriefInputSchema = findProjectsInputSchema.extend({
  audience: z
    .enum(["recruiter", "mentor", "investor", "technical-reviewer", "general"])
    .optional(),
});

export const buildEvidenceGraphInputSchema = findProjectsInputSchema.extend({
  includeResumeBrief: z.boolean().optional(),
});

export const addProjectsInputSchema = hostedReadInputSchema.extend({
  projects: z
    .array(
      z.object({
        title: z.string().min(1).max(500),
        description: z.string().max(2000).optional(),
        primarySkills: z.array(z.string()).optional(),
        githubRepoUrl: z.string().url().optional(),
        evidenceUrls: z.array(z.string().url()).optional(),
        sourceKey: z.string().optional(),
      }),
    )
    .min(1)
    .max(25),
});

export const updateProjectInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1),
  description: z.string().max(2000).optional(),
  primarySkills: z.array(z.string()).optional(),
  currentAsk: z.string().max(500).optional(),
  proofStatements: z.array(z.string()).optional(),
  githubRepoUrl: z.string().url().optional(),
  evidenceUrls: z.array(z.string().url()).optional(),
});

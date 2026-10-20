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

// Hosted credentials and origin are server configuration, never model input.
// This prevents a tool call from pairing an ambient session/env bearer with a
// model-selected destination and exfiltrating the credential.
export const hostedReadInputSchema = z.object({});

export const authStatusInputSchema = hostedReadInputSchema.extend({
  verify: z.boolean().optional(),
});

export const getProjectInputSchema = hostedReadInputSchema.extend({
  projectId: z.string().min(1),
});

export const saveWorkInputSchema = hostedReadInputSchema.extend({
  title: z.string().min(1).max(200),
  note: z.string().max(4000).optional(),
  projectId: z.string().min(1).optional(),
  sourceUrl: z.string().url().optional(),
  operationId: z.string().min(1).optional(),
  visibility: z.enum(["private", "project", "public"]).optional(),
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
  primarySkills: z.array(z.string().min(1).max(160)).max(12).optional(),
  currentAsk: z.string().max(500).optional(),
  proofStatements: z.array(z.string().min(1).max(160)).max(12).optional(),
  githubRepoUrl: z.string().url().optional(),
  evidenceUrls: z.array(z.string().url()).optional(),
});

// Project model. These mirror the hosted contracts in
// apps/web/src/projectModel/contracts.ts and apps/web/src/agentDelegation/
// contracts.ts so a bad change fails here with a readable message instead of
// a generic 400 from the server.
const recordIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/u, "Use letters, numbers, - or _");
const modelText = (max: number) => z.string().trim().min(1).max(max);
const calendarDaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, "Use YYYY-MM-DD");

export const projectReferenceSchema = z
  .object({ ownerId: recordIdSchema, projectId: recordIdSchema })
  .strict();

export const projectModelChangeSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("setGoal"),
      goal: z
        .object({
          id: recordIdSchema,
          title: modelText(120),
          unit: modelText(40),
          target: z.number().finite(),
          targetDate: calendarDaySchema.nullable(),
          current: z.number().finite().nullable().optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("observeGoal"),
      goalId: recordIdSchema,
      value: z.number().finite(),
      observedBy: z.enum(["owner", "observation"]).optional(),
    })
    .strict(),
  z.object({ kind: z.literal("removeGoal"), goalId: recordIdSchema }).strict(),
  z
    .object({
      kind: z.literal("setPart"),
      part: z
        .object({
          id: recordIdSchema,
          name: modelText(80),
          state: modelText(80).nullable(),
          progress: z.number().int().min(0).max(100).nullable(),
          gaps: z.array(modelText(240)).max(6),
          goalIds: z.array(recordIdSchema).max(3),
        })
        .strict(),
    })
    .strict(),
  z.object({ kind: z.literal("removePart"), partId: recordIdSchema }).strict(),
  z
    .object({
      kind: z.literal("proposeMove"),
      move: z
        .object({
          id: recordIdSchema,
          text: modelText(200),
          why: modelText(400).nullable().optional(),
          goalIds: z.array(recordIdSchema).min(1).max(3),
          proposedVia: modelText(40).nullable().optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("closeMove"),
      moveId: recordIdSchema,
      outcome: z.enum(["done", "dropped"]),
    })
    .strict(),
  z
    .object({ kind: z.literal("setAmbition"), text: modelText(600).nullable() })
    .strict(),
  z
    .object({
      kind: z.literal("assignMove"),
      moveId: recordIdSchema,
      assigneeId: recordIdSchema.nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("setMoveBlocked"),
      moveId: recordIdSchema,
      blockedOn: modelText(200).nullable(),
      waitingOn: z
        .union([
          z.object({ builderId: recordIdSchema }).strict(),
          z.object({ label: modelText(120) }).strict(),
        ])
        .nullable()
        .optional(),
    })
    .strict(),
]);

export const projectBriefInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
  sessionId: recordIdSchema.optional(),
});

export const projectModelReadInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
});

export const projectStatusInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
});

export const projectModelChangeInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
  changes: z.array(projectModelChangeSchema).min(1).max(40),
});

export const projectFocusInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
  sessionId: recordIdSchema,
  agent: modelText(40),
  summary: modelText(200),
  paths: z.array(modelText(300)).max(20).optional(),
  partId: recordIdSchema.optional(),
  goalIds: z.array(recordIdSchema).max(3).optional(),
});

export const agentTaskListInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
});

export const agentTaskRequestInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
  moveId: recordIdSchema,
  connectionId: recordIdSchema,
  repo: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u, "Use owner/name"),
  note: z.string().trim().max(1000).optional(),
});

export const agentTaskDecideInputSchema = hostedReadInputSchema.extend({
  projectId: recordIdSchema,
  taskId: recordIdSchema,
  decision: z.enum(["start", "cancel", "accept", "reject", "returned"]),
  expectedRevision: z.number().int().min(0).optional(),
  note: z.string().trim().max(500).optional(),
  artifactUrl: z.string().url().optional(),
  summary: z.string().trim().max(2000).optional(),
});

import { z } from "zod";

import { cycleRecordSchema } from "@/buildCycles/contracts";
import { exhibitRecordSchema } from "@/exhibits/contracts";
import { askRecordSchema } from "@/projectAsks/contracts";
import { productionRecordSchema } from "@/weeklyProduction/contracts";

export const workspaceProjectSchema = z.object({
  id: z.string(),
  builderId: z.string(),
  title: z.string(),
  privacy: z.enum(["public", "private", "link", "encrypted"]),
  currentAsk: z.string().nullish(),
  description: z.string().nullish(),
});
export type WorkspaceProject = z.infer<typeof workspaceProjectSchema>;

export const responseViewSchema = z.object({
  id: z.string(),
  revision: z.number().int(),
  askId: z.string(),
  askRevision: z.number().int(),
  senderName: z.string(),
  message: z.string(),
  recipientReply: z.string().nullable(),
  status: z.enum(["sent", "replied", "closed", "withdrawn"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ResponseView = z.infer<typeof responseViewSchema>;

export const buildWorkspaceSchema = z.object({
  builder: z.object({
    uid: z.string(),
    name: z.string(),
    handle: z.string(),
    teamOperator: z.boolean(),
  }),
  projects: z.array(workspaceProjectSchema),
  cycles: z.array(cycleRecordSchema),
  asks: z.array(askRecordSchema),
  exhibits: z.array(exhibitRecordSchema),
  outputs: z.array(productionRecordSchema),
  responses: z.object({
    sent: z.array(responseViewSchema),
    received: z.array(responseViewSchema),
  }),
  loadedAt: z.string().datetime(),
  recordLimit: z.literal(100),
});
export type BuildWorkspaceData = z.infer<typeof buildWorkspaceSchema>;

export const workspaceEvidenceSchema = z.object({
  entries: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      visibility: z.enum(["public", "private"]),
      evidenceLinks: z.array(z.string()).nullish(),
      agentDrafted: z.boolean().optional(),
    }),
  ),
});
export type WorkspaceEvidence = z.infer<
  typeof workspaceEvidenceSchema
>["entries"][number];

import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import {
  criteriaSchema,
  discoverInputSchema,
  recordSchema,
  judgmentSchema,
} from "./contracts";

export const WORKSPACE_LIMITS = {
  intents: 20,
  receipts: 100,
  seen: 500,
  outcomes: 200,
  externalReviewsPerDay: 20,
  dueWatches: 5,
} as const;

export const intentSchema = discoverInputSchema.omit({ limit: true }).extend({
  id: recordIdSchema,
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  checkedAt: z.string().datetime().nullable(),
});
export type SavedIntent = z.infer<typeof intentSchema>;
export const receiptSchema = z
  .object({
    id: recordIdSchema,
    intentId: recordIdSchema,
    recordId: recordIdSchema,
    recordVersion: z.string(),
    discoveredAt: z.string().datetime(),
    judgment: judgmentSchema,
    status: z.enum(["new", "saved", "dismissed"]),
  })
  .strict();
export const outcomeSchema = z
  .object({
    id: recordIdSchema,
    receiptId: recordIdSchema,
    intentId: recordIdSchema,
    action: z.enum([
      "saved",
      "dismissed",
      "applied",
      "attended",
      "contacted",
      "collaborated",
      "shipped",
    ]),
    evidence: z.literal("self_reported"),
    recordedAt: z.string().datetime(),
  })
  .strict();
export const workspaceSchema = z
  .object({
    schemaVersion: z.literal(1),
    ownerId: recordIdSchema,
    revision: z.number().int().min(0),
    updatedAt: z.string().datetime(),
    nextDueAt: z.string().datetime(),
    intents: z.array(intentSchema).max(WORKSPACE_LIMITS.intents),
    receipts: z.array(receiptSchema).max(WORKSPACE_LIMITS.receipts),
    seen: z
      .array(
        z.object({ id: recordIdSchema, intentId: recordIdSchema }).strict(),
      )
      .max(WORKSPACE_LIMITS.seen),
    outcomes: z.array(outcomeSchema).max(WORKSPACE_LIMITS.outcomes),
    checkCursor: z.number().int().min(0),
    externalBudget: z
      .object({
        day: z.string(),
        reserved: z
          .number()
          .int()
          .min(0)
          .max(WORKSPACE_LIMITS.externalReviewsPerDay),
      })
      .strict(),
  })
  .strict();
export type IntelligenceWorkspace = z.infer<typeof workspaceSchema>;
const revision = z.number().int().min(0);
export const workspaceCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      expectedRevision: revision,
      id: recordIdSchema.optional(),
      request: z.string().trim().min(2).max(1000),
      criteria: criteriaSchema.default({ excludedOrganizations: [] }),
      allowExternalProcessing: z.boolean().default(false),
      active: z.boolean().default(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("remove"),
      expectedRevision: revision,
      id: recordIdSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("pause"),
      expectedRevision: revision,
      id: recordIdSchema,
      active: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.literal("outcome"),
      expectedRevision: revision,
      eventId: recordIdSchema,
      receiptId: recordIdSchema,
      outcome: outcomeSchema.shape.action,
    })
    .strict(),
  z.object({ action: z.literal("clear"), expectedRevision: revision }).strict(),
]);
export type WorkspaceCommand = z.infer<typeof workspaceCommandSchema>;
export const refreshSchema = z
  .object({
    expectedRevision: revision,
    intentId: recordIdSchema,
    shadow: z.boolean().default(false),
  })
  .strict();
export const workspaceViewSchema = z
  .object({
    workspace: workspaceSchema,
    items: z.array(
      z
        .object({
          receipt: receiptSchema,
          record: recordSchema.nullable(),
          availability: z.enum(["current", "unavailable"]),
        })
        .strict(),
    ),
    privacy: z.string(),
  })
  .strict();
export type WorkspaceView = z.infer<typeof workspaceViewSchema>;

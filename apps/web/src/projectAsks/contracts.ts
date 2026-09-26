import { z } from "zod";

import {
  calendarDaySchema,
  projectReferenceSchema,
  publicationSchema,
  recordFields,
  recordIdSchema,
  revisionInputSchema,
} from "@/building/contracts";

export const askRecordSchema = z
  .object({
    ...recordFields,
    project: projectReferenceSchema,
    title: z.string().min(1).max(160),
    text: z.string().trim().min(1).max(2000),
    kind: z.enum(["need", "offer"]),
    expiresOn: calendarDaySchema,
    publication: publicationSchema,
    lifecycle: z.enum(["open", "resolved"]),
    resolution: z.string().max(1000).nullable(),
    sourceFingerprint: z.string(),
    approvedAt: z.string().datetime().nullable(),
  })
  .strict();
export type ProjectAsk = z.infer<typeof askRecordSchema>;

export const askCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      expectedRevision: revisionInputSchema,
      project: projectReferenceSchema,
      kind: z.enum(["need", "offer"]),
      expiresOn: calendarDaySchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("publish"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
      approveExactContent: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("resolve"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
      resolution: z.string().trim().max(1000),
    })
    .strict(),
  z
    .object({
      action: z.literal("withdraw"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
    })
    .strict(),
]);
export type AskCommand = z.infer<typeof askCommandSchema>;

export const responseRecordSchema = z
  .object({
    ...recordFields,
    askId: recordIdSchema,
    recipientId: recordIdSchema,
    askRevision: z.number().int().min(1),
    senderName: z.string().max(100),
    message: z.string().max(2000),
    recipientReply: z.string().max(2000).nullable(),
    status: z.enum(["sent", "replied", "closed", "withdrawn"]),
  })
  .strict();
export type AskResponse = z.infer<typeof responseRecordSchema>;
export const responseCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("respond"),
      askId: recordIdSchema,
      expectedRevision: revisionInputSchema,
      senderName: z.string().trim().min(1).max(100),
      message: z.string().trim().min(1).max(2000),
      shareWithProjectOwner: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("reply"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
      message: z.string().trim().min(1).max(2000),
    })
    .strict(),
  z
    .object({
      action: z.enum(["close", "withdraw"]),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
    })
    .strict(),
]);
export type ResponseCommand = z.infer<typeof responseCommandSchema>;

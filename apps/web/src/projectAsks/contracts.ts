import {
  recordFields,
  recordIdSchema,
  revisionInputSchema,
} from "@buffalo/schema";
import { z } from "zod";

export {
  askCommandSchema,
  askRecordSchema,
  MAX_OPEN_ASKS,
  type AskCommand,
  type ProjectAsk,
} from "@buffalo/schema";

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

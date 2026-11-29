import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

/**
 * A response is an Exchange kept on a Work Project instead of on one person:
 * someone answers a Project's published ask, and every owner of the Project
 * sees the same record. The responder is the one who opened it, so their moves
 * are "responder" and the Project's owners and co-owners move as "project".
 *
 * Client-safe: the wire shapes for `/api/building/responses`.
 */

export const responseMoveSchema = z
  .object({
    at: z.string().datetime(),
    by: z.enum(["responder", "project"]),
    did: z.enum(["sent", "answered", "declined", "withdrawn"]),
    /** The mover's own words. Cleared when the responder takes it back. */
    note: z.string().trim().max(2000).optional(),
  })
  .strict();
export type ResponseMove = z.infer<typeof responseMoveSchema>;

export const projectExchangeSchema = z
  .object({
    id: recordIdSchema,
    kind: z.literal("response"),
    /** The Work Project: its storage owner and its id. */
    ownerId: recordIdSchema,
    projectId: recordIdSchema,
    askId: recordIdSchema,
    askRevision: z.number().int().min(1),
    /** The ask's title, as the responder read it. */
    subject: z.string().max(300),
    responderId: recordIdSchema,
    /** The name the responder chose to share. */
    responderName: z.string().max(100),
    moves: z.array(responseMoveSchema).min(1).max(2),
    /** When the responder last looked. A later reply is news to them. */
    seenAt: z.string().datetime().nullable(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();
export type ProjectExchange = z.infer<typeof projectExchangeSchema>;

export const responseStatusSchema = z.enum([
  "sent",
  "replied",
  "closed",
  "withdrawn",
]);
export type ResponseStatus = z.infer<typeof responseStatusSchema>;

/** What either side reads: the exchange, never the other account's identifier. */
export const responseViewSchema = z.object({
  id: recordIdSchema,
  askId: recordIdSchema,
  subject: z.string(),
  senderName: z.string(),
  message: z.string(),
  reply: z.string().nullable(),
  status: responseStatusSchema,
  /** A reply the responder has not yet looked at. */
  news: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ResponseView = z.infer<typeof responseViewSchema>;

export const responseCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("respond"),
      askId: recordIdSchema,
      senderName: z.string().trim().min(1).max(100),
      message: z.string().trim().min(1).max(2000),
      shareWithProjectOwner: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("reply"),
      id: recordIdSchema,
      message: z.string().trim().min(1).max(2000),
    })
    .strict(),
  z
    .object({
      action: z.enum(["close", "withdraw", "seen"]),
      id: recordIdSchema,
    })
    .strict(),
]);
export type ResponseCommand = z.infer<typeof responseCommandSchema>;

/** A pending invite, shown read-only beside a Project's responses. */
export const pendingInviteViewSchema = z.object({
  id: z.string(),
  kind: z.enum(["collaborator", "co_owner"]),
  inviteeEmail: z.string().nullable(),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});
export type PendingInviteView = z.infer<typeof pendingInviteViewSchema>;

export const projectIncomingSchema = z.object({
  responses: z.array(responseViewSchema),
  invites: z.array(pendingInviteViewSchema),
});
export type ProjectIncoming = z.infer<typeof projectIncomingSchema>;

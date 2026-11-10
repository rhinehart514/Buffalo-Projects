import { z } from "zod";

/**
 * An Exchange is one thing between a person and another party: a question
 * asked, a question received, an application, or an agreement to do work. It
 * is a list of dated moves, and everything else (whose move it is, whether it
 * is closed, when payment is due) is derived from that list.
 *
 * Client-safe: the wire shape for `/api/builder/exchanges` and the page the
 * other side opens from a link.
 */

export const exchangeKindSchema = z.enum([
  "ask",
  "answer",
  "application",
  "agreement",
]);
export type ExchangeKind = z.infer<typeof exchangeKindSchema>;

export const moveKindSchema = z.enum([
  "drafted",
  "sent",
  "received",
  "answered",
  "signed",
  "delivered",
  "paid",
  "declined",
  "withdrawn",
  "expired",
]);
export type MoveKind = z.infer<typeof moveKindSchema>;

/** Who acted in the world. */
export const moverSchema = z.enum(["you", "them", "buffalo"]);
export type Mover = z.infer<typeof moverSchema>;

/**
 * How Buffalo Projects knows the move happened. A move made through the link
 * is the other side's own act; a move the owner recorded is the owner's word.
 */
export const moveViaSchema = z.enum(["owner", "link", "system"]);
export type MoveVia = z.infer<typeof moveViaSchema>;

export const moveSchema = z.object({
  at: z.string().datetime(),
  by: moverSchema,
  did: moveKindSchema,
  via: moveViaSchema,
  /** The answer, the reason, or the name signed. Always the mover's own words. */
  note: z.string().trim().max(2000).optional(),
});
export type Move = z.infer<typeof moveSchema>;

export const counterpartySchema = z.object({
  kind: z.enum(["organization", "person", "program", "agency"]),
  name: z.string().trim().min(1).max(160),
  /** Set when the other side is an Organization Buffalo Projects has a page for. */
  organizationSlug: z.string().trim().min(1).max(120).optional(),
});
export type Counterparty = z.infer<typeof counterpartySchema>;

export const exchangeAboutSchema = z.object({
  jobId: z.string().trim().min(1).max(200).optional(),
  projectId: z.string().trim().min(1).max(200).optional(),
});
export type ExchangeAbout = z.infer<typeof exchangeAboutSchema>;

/** What an agreement commits both sides to. */
export const agreementTermsSchema = z.object({
  work: z.string().trim().min(1).max(2000),
  /** Whole cents, so no amount is ever rounded in transit. */
  amountCents: z.number().int().min(0).max(100_000_000),
  /** Days after delivery that payment is due. New York's default is 30. */
  payWithinDays: z.number().int().min(1).max(120),
});
export type AgreementTerms = z.infer<typeof agreementTermsSchema>;

export const exchangeSchema = z.object({
  id: z.string().min(1),
  kind: exchangeKindSchema,
  /** One sentence: the question, the role, or the work. */
  subject: z.string().trim().min(1).max(300),
  with: counterpartySchema,
  about: exchangeAboutSchema.optional(),
  terms: agreementTermsSchema.optional(),
  moves: z.array(moveSchema).min(1).max(40),
  /** When the owner last looked. A later move by the other side is news. */
  seenAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Exchange = z.infer<typeof exchangeSchema>;

/** What an owner sends to open one. Only an agreement carries terms. */
export const openExchangeSchema = z
  .object({
    kind: z.enum(["ask", "application", "agreement"]),
    subject: exchangeSchema.shape.subject,
    with: counterpartySchema,
    about: exchangeAboutSchema.optional(),
    terms: agreementTermsSchema.optional(),
    /** Opened already sent, or kept as a draft. */
    sent: z.boolean(),
  })
  .refine((input) => (input.kind === "agreement") === Boolean(input.terms), {
    message: "An agreement states its terms; nothing else does.",
    path: ["terms"],
  });
export type OpenExchange = z.infer<typeof openExchangeSchema>;

/** A question someone puts to a person through that person's link. */
export const incomingQuestionSchema = z.object({
  from: z.string().trim().min(1).max(160),
  question: exchangeSchema.shape.subject,
});
export type IncomingQuestion = z.infer<typeof incomingQuestionSchema>;

export const ownerMoveSchema = z.object({
  did: moveKindSchema,
  note: moveSchema.shape.note,
});
export type OwnerMove = z.infer<typeof ownerMoveSchema>;

/** What the other side may do from the link. */
export const linkMoveSchema = z.object({
  did: z.enum(["answered", "signed", "paid", "declined"]),
  note: moveSchema.shape.note,
});
export type LinkMove = z.infer<typeof linkMoveSchema>;

export type Turn = "yours" | "theirs" | "nobody";

/** The page the other side opens: nothing about the owner beyond this exchange. */
export const linkViewSchema = z.object({
  from: z.string(),
  kind: exchangeKindSchema,
  subject: z.string(),
  to: z.string(),
  terms: agreementTermsSchema.optional(),
  moves: z.array(
    moveSchema.pick({ at: true, by: true, did: true, note: true }),
  ),
  /** What this reader can do now. Empty once it is closed or not their move. */
  can: z.array(linkMoveSchema.shape.did),
  /** The date payment is due, once the work is delivered. */
  payDue: z.string().datetime().nullable(),
});
export type LinkView = z.infer<typeof linkViewSchema>;

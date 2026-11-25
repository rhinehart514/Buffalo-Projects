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
  "question",
  "answer",
  "application",
  "agreement",
  "share",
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
  /** The signer's mailing address, given when they sign an agreement. */
  address: z.string().trim().max(300).optional(),
});
export type Move = z.infer<typeof moveSchema>;

export const counterpartySchema = z.object({
  kind: z.enum(["organization", "person", "program", "agency"]),
  name: z.string().trim().min(1).max(160),
  /** Set when the other side is an Organization Buffalo Projects has a page for. */
  organizationSlug: z.string().trim().min(1).max(120).optional(),
  /** Their GitHub login, when the owner gave it: it is where their face comes from. */
  github: z
    .string()
    .regex(/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i)
    .optional(),
});

export const exchangeAboutSchema = z.object({
  jobId: z.string().trim().min(1).max(200).optional(),
  /** The Work Project this is about. */
  projectId: z.string().trim().min(1).max(200).optional(),
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const serviceSchema = z.object({
  what: z.string().trim().min(1).max(300),
  valueCents: z.number().int().min(0).max(100_000_000),
});
export type Service = z.infer<typeof serviceSchema>;

/**
 * What an agreement commits both sides to. The fields past the first three are
 * the contents New York's General Business Law §1412 lists for a freelance
 * contract; each is optional so a small job can still be agreed in a line.
 */
/**
 * What an agreement is for: work one side does for the other, or goods one
 * side sells. Freelance law applies only to work.
 */
export const agreementForSchema = z.enum(["work", "goods"]);
export type AgreementFor = z.infer<typeof agreementForSchema>;

export const agreementTermsSchema = z.object({
  /** Unset on older agreements, which were all for work. */
  for: agreementForSchema.optional(),
  work: z.string().trim().min(1).max(2000),
  /** Whole cents, so no amount is ever rounded in transit. */
  amountCents: z.number().int().min(0).max(100_000_000),
  /** Days after delivery that payment is due. New York's default is 30. */
  payWithinDays: z.number().int().min(1).max(120),
  /** Each service and its value. When given, they add up to the amount. */
  services: z.array(serviceSchema).min(1).max(20).optional(),
  /** The rate and how it is paid: "Fixed fee, by bank transfer". */
  rate: z.string().trim().max(200).optional(),
  /** A fixed payment date, used instead of days after delivery. */
  payBy: day.optional(),
  /** The day by which the worker sends the list of completed services. */
  submitBy: day.optional(),
  /** The worker's mailing address. */
  workerAddress: z.string().trim().max(300).optional(),
  /** For goods: the day they are handed over. */
  deliverBy: day.optional(),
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
  /** A line from the sender, shown to the person a project is shared with. */
  note: z.string().trim().max(600).optional(),
  /**
   * Each time the other side opened a shared project, oldest first. Opens a
   * few minutes apart count once, so reloading a page is not counted twice.
   */
  opens: z.array(z.string().datetime()).max(400).default([]),
  /** Set when the reader of a shared project said they would use it. */
  wouldUseAt: z.string().datetime().optional(),
  /** For a share a reader passed on: the name of who passed it. */
  passedOnBy: z.string().trim().min(1).max(160).optional(),
  /**
   * For a share: what its reader asked from the page, oldest first, and the
   * link each answer will appear at, so the page can say so after a reload.
   */
  asked: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(300),
        at: z.string().datetime(),
        token: z.string().min(1).max(80),
      }),
    )
    .max(10)
    .optional(),
  /** When the owner last looked. A later move by the other side is news. */
  seenAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Exchange = z.infer<typeof exchangeSchema>;

/** What an owner sends to open one. Only an agreement carries terms. */
export const openExchangeSchema = z
  .object({
    kind: z.enum(["question", "application", "agreement", "share"]),
    subject: exchangeSchema.shape.subject,
    note: exchangeSchema.shape.note,
    with: counterpartySchema,
    about: exchangeAboutSchema.optional(),
    terms: agreementTermsSchema.optional(),
    /** Opened already sent, or kept as a draft. */
    sent: z.boolean(),
  })
  .refine((input) => (input.kind === "agreement") === Boolean(input.terms), {
    message: "An agreement states its terms; nothing else does.",
    path: ["terms"],
  })
  .refine(
    (input) =>
      !input.terms?.services ||
      input.terms.services.reduce((sum, item) => sum + item.valueCents, 0) ===
        input.terms.amountCents,
    { message: "The services add up to the amount.", path: ["terms"] },
  );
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

/** What the other side may do from the link. */
export const linkMoveSchema = z.object({
  did: z.enum(["answered", "signed", "paid", "declined"]),
  note: moveSchema.shape.note,
  address: moveSchema.shape.address,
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
    moveSchema.pick({
      at: true,
      by: true,
      did: true,
      note: true,
      address: true,
    }),
  ),
  /** What this reader can do now. Empty once it is closed or not their move. */
  can: z.array(linkMoveSchema.shape.did),
  /** The date payment is due, once the work is delivered. */
  payDue: z.string().datetime().nullable(),
  /** A line from the sender, for a shared project. */
  note: z.string().optional(),
  /** For a shared project: what it is, and who stands behind each line. */
  project: z
    .object({
      name: z.string(),
      sub: z.string(),
      liveUrl: z.string().nullable(),
      /** Where Open goes: its live site, else its public repository. */
      openUrl: z.string().nullable().default(null),
      /** True when the project has a picture this reader can load. */
      picture: z.boolean().default(false),
      facts: z.array(z.object({ says: z.string(), behind: z.string() })),
    })
    .nullable()
    .default(null),
  /** Whether this reader may put a question to the sender from here. */
  canAsk: z.boolean().default(false),
  /** Whether this reader may pass the project on to someone else. */
  canPassOn: z.boolean().default(false),
  /** True once this reader has said they would use it. */
  saidWouldUse: z.boolean().default(false),
  /** For a shared project that is no longer open: how it ended. */
  ended: z.enum(["withdrawn", "expired"]).nullable().default(null),
  /** For a shared project: what this reader asked, and where each answer is. */
  asked: z
    .array(
      z.object({
        question: z.string(),
        at: z.string().datetime(),
        path: z.string(),
      }),
    )
    .default([]),
  /** For an agreement: which of the contents the state's law lists it states. */
  contents: z
    .object({ stated: z.array(z.string()), missing: z.array(z.string()) })
    .nullable(),
});
export type LinkView = z.infer<typeof linkViewSchema>;

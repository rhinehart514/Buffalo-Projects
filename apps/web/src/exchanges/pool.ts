import { z } from "zod";

/**
 * Questions several people have asked one employer about its own postings,
 * pooled so the employer is asked once. Client-safe: the rules for choosing
 * which questions go out, and the shapes the employer's page reads.
 */

/** No more than this many questions in one read. More is a survey. */
export const QUESTIONS_PER_READ = 8;
/** A count of people is only shown at or above this, so nobody can be singled out. */
export const ASKER_FLOOR = 5;

export const poolAnswerSchema = z.object({
  did: z.enum(["answered", "declined"]),
  note: z.string().trim().max(600).optional(),
  at: z.string().datetime(),
});
export type PoolAnswer = z.infer<typeof poolAnswerSchema>;

export const pooledAskSchema = z.object({
  id: z.string().min(1),
  organizationSlug: z.string().min(1),
  organizationName: z.string().min(1),
  jobId: z.string().min(1),
  subject: z.string().min(1),
  askers: z.array(
    z.object({ uid: z.string().min(1), exchangeId: z.string().min(1) }),
  ),
  /** The same people by id alone, so one person's asks can be found and removed. */
  askerIds: z.array(z.string().min(1)),
  firstAskedAt: z.string().datetime(),
  lastAskedAt: z.string().datetime(),
  answer: poolAnswerSchema.nullable(),
});
export type PooledAsk = z.infer<typeof pooledAskSchema>;

/** One answer the employer gives from the read. */
export const readAnswerSchema = z.object({
  askId: z.string().min(1),
  /** Still open, filled, or can't say. */
  reply: z.enum(["open", "filled", "cant-say"]),
  note: z.string().trim().max(600).optional(),
});
export type ReadAnswer = z.infer<typeof readAnswerSchema>;

export const REPLY_WORDS: Record<ReadAnswer["reply"], string> = {
  open: "Still open",
  filled: "Filled or closed",
  "cant-say": "Can’t say",
};

/** What the employer's page shows. It never names or counts a single asker. */
export const employerReadViewSchema = z.object({
  organizationName: z.string(),
  questions: z.array(
    z.object({
      askId: z.string(),
      subject: z.string(),
      /** How many people asked, or null below the floor. */
      askers: z.number().int().nullable(),
      answered: z.string().nullable(),
    }),
  ),
});
export type EmployerReadView = z.infer<typeof employerReadViewSchema>;

/** The stable id of one job's pooled question. */
export function pooledAskId(organizationSlug: string, jobId: string): string {
  return `${organizationSlug}__${jobId}`
    .replace(/[^\w.-]+/g, "-")
    .slice(0, 300);
}

/** The count to show the employer: exact from the floor up, otherwise nothing. */
export function shownAskers(count: number): number | null {
  return count >= ASKER_FLOOR ? count : null;
}

/**
 * Which unanswered questions go in the next read: the ones most people are
 * waiting on, then the ones that have waited longest, capped.
 */
export function pickQuestions(
  asks: readonly PooledAsk[],
  cap = QUESTIONS_PER_READ,
): PooledAsk[] {
  return asks
    .filter((ask) => ask.answer === null && ask.askers.length > 0)
    .sort(
      (a, b) =>
        b.askers.length - a.askers.length ||
        a.firstAskedAt.localeCompare(b.firstAskedAt),
    )
    .slice(0, cap);
}

/** The employer's reply as the move it makes on each asker's exchange. */
export function replyAsMove(answer: ReadAnswer): {
  did: "answered" | "declined";
  note: string;
} {
  const words = REPLY_WORDS[answer.reply];
  return {
    did: answer.reply === "cant-say" ? "declined" : "answered",
    note: answer.note ? `${words}. ${answer.note}` : `${words}.`,
  };
}

export function employerReadView(
  organizationName: string,
  asks: readonly PooledAsk[],
): EmployerReadView {
  return {
    organizationName,
    questions: asks.map((ask) => ({
      askId: ask.id,
      subject: ask.subject,
      askers: shownAskers(ask.askers.length),
      answered: ask.answer?.note ?? null,
    })),
  };
}

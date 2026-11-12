import { z } from "zod";

/**
 * Questions several people have asked one employer about its own postings,
 * pooled so the employer is asked once. Client-safe: the shapes and the rule
 * that keeps a single asker from being singled out. The employer's side, the
 * link it replies from, is `organizations/employerRead.ts`.
 */

/** A count of people is only shown at or above this, so nobody can be singled out. */
export const ASKER_FLOOR = 5;

/** What the employer said, in the words each asker is told. */
export const poolAnswerSchema = z.object({
  note: z.string().trim().min(1).max(600),
  at: z.string().datetime(),
});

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

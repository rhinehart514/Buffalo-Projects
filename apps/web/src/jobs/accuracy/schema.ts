import { z } from "zod";

/**
 * What the weekly accuracy audit records about one sampled job. A job is
 * exactly right when every field that could be read at its source matches
 * what Buffalo Projects shows; it is unverifiable when the source could not
 * be read at all.
 */

/** The ways a published job can disagree with its live source. */
export const ACCURACY_ERROR_TYPES = [
  /** The source says the posting is gone, filled, or closed. */
  "closed",
  "title",
  "location",
  /** The employer states pay; the listing shows none. */
  "pay-missing",
  /** The listing shows pay the employer does not state. */
  "pay-wrong",
  "employment-type",
  "posted-date",
  /** The source has a description; the listing has none. */
  "description-missing",
  /** The apply link is broken while the posting itself is up. */
  "apply-link",
] as const;
export const AccuracyErrorTypeSchema = z.enum(ACCURACY_ERROR_TYPES);
export type AccuracyErrorType = z.infer<typeof AccuracyErrorTypeSchema>;

export const ACCURACY_FIELDS = [
  "open",
  "title",
  "location",
  "pay",
  "employment-type",
  "posted-date",
  "description",
  "apply-link",
] as const;
export const AccuracyFieldSchema = z.enum(ACCURACY_FIELDS);
export type AccuracyField = z.infer<typeof AccuracyFieldSchema>;

const UNVERIFIABLE_REASONS = [
  "no-url",
  /** HTTP 401 or 403: the source refused an automated read. */
  "blocked",
  "rate-limited",
  /** Timeout, network failure, or a server error. */
  "unreachable",
  /** The page renders in the browser and serves no readable posting. */
  "js-only",
  /** The posting is a PDF or Word file, which this reader does not open. */
  "document",
  "redirected-off-host",
  /** The source's robots.txt disallows, or would not say whether it allows, the read. */
  "robots-disallowed",
] as const;
const UnverifiableReasonSchema = z.enum(UNVERIFIABLE_REASONS);
export type UnverifiableReason = z.infer<typeof UnverifiableReasonSchema>;

const FieldErrorSchema = z.strictObject({
  type: AccuracyErrorTypeSchema,
  /** What Buffalo Projects showed. */
  shown: z.string(),
  /** What the source said. */
  source: z.string(),
});
export type FieldError = z.infer<typeof FieldErrorSchema>;

const ResultIdentity = {
  jobId: z.string(),
  sourceId: z.string(),
  employer: z.string().nullable(),
  title: z.string().nullable(),
  url: z.string().nullable(),
};

export const JobAuditResultSchema = z.discriminatedUnion("verdict", [
  z.strictObject({
    ...ResultIdentity,
    verdict: z.literal("exact"),
    checked: z.array(AccuracyFieldSchema),
  }),
  z.strictObject({
    ...ResultIdentity,
    verdict: z.literal("error"),
    checked: z.array(AccuracyFieldSchema),
    errors: z.array(FieldErrorSchema).min(1),
  }),
  z.strictObject({
    ...ResultIdentity,
    verdict: z.literal("unverifiable"),
    reason: UnverifiableReasonSchema,
    detail: z.string(),
  }),
]);
export type JobAuditResult = z.infer<typeof JobAuditResultSchema>;

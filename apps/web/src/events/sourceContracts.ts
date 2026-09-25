import { z } from "zod";

import { EventFeedSchema } from "./feeds";
import { EventSourceRecordSchema } from "./schema";

const probability = z.number().min(0).max(1);

/**
 * Jev's screening of a submitted page, shown to the reviewing admin. These
 * are probabilities, never a decision: only an admin approves a source.
 */
export const EventSourceScreeningSchema = z.strictObject({
  publicCalendar: probability,
  westernNewYork: probability,
  spam: probability,
});

export type EventSourceScreening = z.infer<typeof EventSourceScreeningSchema>;

/**
 * Organizer-submitted event sources. The feed itself is an EventFeed, the same
 * contract as the reviewed feeds in feeds.ts; the rest is review bookkeeping.
 * Client-safe: no server imports.
 */
export const EventSourceSubmissionSchema = z.object({
  feed: EventFeedSchema,
  organizationId: z.string().min(1),
  submittedUrl: z.url({ protocol: /^https$/ }),
  submittedBy: z.string().min(1),
  /** How the reader was chosen, in words an organizer and an admin can read. */
  detectedVia: z.string().min(1),
  /** Upcoming events found at submission; null when only AI can count them. */
  previewEventCount: z.number().int().nonnegative().nullable(),
  /** Null when Jev was unavailable at submission. */
  screening: EventSourceScreeningSchema.nullable(),
  status: z.enum(["pending", "approved", "rejected"]),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  reviewedAt: z.iso.datetime().nullable(),
  reviewedBy: z.string().nullable(),
  reviewReason: z.string().nullable(),
});

export type EventSourceSubmission = z.infer<typeof EventSourceSubmissionSchema>;

const sourceUrl = z
  .string()
  .trim()
  .pipe(z.url({ protocol: /^https$/, error: "Enter a full https:// link" }));

export const EventSourcePreviewCommandSchema = z
  .object({ url: sourceUrl })
  .strict();

export type EventSourcePreviewCommand = z.infer<
  typeof EventSourcePreviewCommandSchema
>;

export const EventSourceSubmitCommandSchema = z
  .object({
    url: sourceUrl,
    type: z.string().trim().max(120),
    audience: z.string().trim().max(240),
  })
  .strict();

export type EventSourceSubmitCommand = z.infer<
  typeof EventSourceSubmitCommandSchema
>;

export const EventSourceReviewCommandSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    reason: z.string().trim().min(1).max(1_000),
  })
  .strict();

export const EventEvidenceSchema = z
  .object({
    name: z.string(),
    date: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    venue: z.string(),
    url: z.string(),
  })
  .partial();

/** What an organizer sees before confirming: typed records, plus quotes for AI reads. */
export const EventSourcePreviewSchema = z.object({
  format: EventFeedSchema.shape.format,
  feedUrl: z.url(),
  detectedVia: z.string(),
  /** Page sources need the model; without a key the preview cannot read them. */
  aiUnavailable: z.boolean(),
  events: z.array(
    z.object({
      record: EventSourceRecordSchema,
      evidence: EventEvidenceSchema.nullable(),
    }),
  ),
  rejected: z.array(z.string()),
  pastCount: z.number().int().nonnegative(),
  cancelledCount: z.number().int().nonnegative(),
  outOfScopeCount: z.number().int().nonnegative(),
});

export type EventSourcePreview = z.infer<typeof EventSourcePreviewSchema>;

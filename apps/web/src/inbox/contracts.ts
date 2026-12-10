import { z } from "zod";

import { EventSourceRecordSchema } from "@/events/schema";

/**
 * Buffalo Inbox: organizations forward their newsletters, and anyone forwards
 * an event email, to an address on INBOX_DOMAIN. Messages land in an admin
 * review queue; nothing an email says is published until an admin approves
 * one event at a time. Client-safe: no server imports.
 */
export const INBOX_DOMAIN = "in.buffaloprojects.com";

/** Local part for community tips. */
export const TIPS_LOCAL_PART = "tips";

/**
 * Local parts that never route to an organization, even if one later takes
 * the slug, so role mail and tips cannot be captured by a slug claim.
 */
export const RESERVED_LOCAL_PARTS: ReadonlySet<string> = new Set([
  TIPS_LOCAL_PART,
  "abuse",
  "admin",
  "hostmaster",
  "noreply",
  "no-reply",
  "postmaster",
  "security",
  "webmaster",
]);

/** Raw email content is held this long for review and re-extraction. */
export const INBOX_CONTENT_RETENTION_DAYS = 30;

/** @public Kept for the Organization team's inbox address; no screen shows it since `/manage` was retired. */
export function inboxAddress(slug: string): string {
  return `${slug}@${INBOX_DOMAIN}`;
}

export const InboxRouteSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("organization"),
    organizationId: z.string().min(1),
    organizationSlug: z.string().min(1),
    organizationName: z.string().min(1),
  }),
  z.strictObject({ kind: z.literal("tip") }),
  /**
   * A signed-in person asking to host an event (ADR 0008). Their name is the
   * host; their uid stays here and never reaches the published record.
   */
  z.strictObject({
    kind: z.literal("person"),
    uid: z.string().min(1),
    name: z.string().min(1).max(80),
  }),
]);

export type InboxRoute = z.infer<typeof InboxRouteSchema>;

/** Opt-outs and rate limits are kept per route. */
export function routeKey(route: InboxRoute): string {
  if (route.kind === "person") {
    return `person:${route.uid}`;
  }
  return route.kind === "tip"
    ? TIPS_LOCAL_PART
    : `organization:${route.organizationId}`;
}

export const NEEDS_REVIEW_REASONS = [
  "publicness",
  "link",
  "duplicate",
] as const;

export type NeedsReviewReason = (typeof NEEDS_REVIEW_REASONS)[number];

const httpsUrl = z.url({ protocol: /^https$/ });

/**
 * A record drafted from an email. It is the admin-event shape except that the
 * source link may be missing: an email often has no public page to cite, and
 * the reviewing admin supplies one before approval.
 */
export const InboxDraftRecordSchema = z.strictObject({
  ...EventSourceRecordSchema.shape,
  sourceUrl: httpsUrl.nullable(),
});

/** The email text behind each drafted field; every value quotes the email. */
export const InboxEvidenceSchema = z.strictObject({
  name: z.string().min(1),
  date: z.string().min(1),
  startTime: z.string().min(1).optional(),
  endTime: z.string().min(1).optional(),
  venue: z.string().min(1).optional(),
  url: z.string().min(1).optional(),
});

export const InboxCandidateSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  record: InboxDraftRecordSchema,
  evidence: InboxEvidenceSchema,
  needsReview: z.array(z.enum(NEEDS_REVIEW_REASONS)),
  possibleDuplicates: z.array(
    z.strictObject({
      id: z.string().min(1),
      name: z.string().min(1),
      dateOrCadence: z.string(),
    }),
  ),
  status: z.enum(["pending", "approved", "rejected"]),
  /**
   * A person's event that takes its lineup on its own page (ADR 0008): the
   * slot length and the instants the night runs, which the record's wording
   * doesn't keep.
   */
  lineup: z
    .strictObject({
      slotMinutes: z.number().int().min(1).max(30),
      startsAt: z.string(),
      endsAt: z.string().nullable(),
    })
    .nullable()
    .optional(),
  /**
   * The Project a person hosts the night for, from their canvas. Private: it
   * puts the night in that project's room and is never published.
   */
  forProject: z.string().max(128).nullable().optional(),
  reviewedAt: z.iso.datetime().nullable(),
  reviewedBy: z.string().nullable(),
  reviewReason: z.string().nullable(),
});

export type InboxCandidate = z.infer<typeof InboxCandidateSchema>;

const authResult = z.string().max(40).nullable();

export const InboxMessageSchema = z.strictObject({
  id: z.string().regex(/^[a-f0-9]{64}$/),
  resendEmailId: z.string().min(1),
  route: InboxRouteSchema,
  /** Subject with forward prefixes and addresses removed. */
  subject: z.string().max(300),
  /** Sender's domain only; the address itself is not kept. */
  senderDomain: z.string().max(253).nullable(),
  authentication: z
    .strictObject({ spf: authResult, dkim: authResult, dmarc: authResult })
    .nullable(),
  attachmentCount: z.number().int().nonnegative(),
  /**
   * "pending_extraction": stored, no decision yet (no Jev key, or it failed).
   * "in_review": extracted; candidates await an admin.
   * "closed": every candidate decided, or the message was dismissed.
   */
  status: z.enum(["pending_extraction", "in_review", "closed"]),
  extractionNote: z.string().max(500).nullable(),
  /** Sanitized Markdown; null once purged after contentExpiresAt. */
  content: z.string().nullable(),
  contentExpiresAt: z.iso.datetime(),
  candidates: z.array(InboxCandidateSchema),
  receivedAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type InboxMessage = z.infer<typeof InboxMessageSchema>;

/** Admin decision on one candidate. `record` carries the admin's edits. */
export const InboxCandidateReviewCommandSchema = z.discriminatedUnion(
  "decision",
  [
    z.strictObject({
      decision: z.literal("approve"),
      candidateId: z.string().min(1),
      reason: z.string().trim().min(1).max(1_000),
      record: EventSourceRecordSchema,
    }),
    z.strictObject({
      decision: z.literal("reject"),
      candidateId: z.string().min(1),
      reason: z.string().trim().min(1).max(1_000),
    }),
  ],
);

export type InboxCandidateReviewCommand = z.infer<
  typeof InboxCandidateReviewCommandSchema
>;

export const InboxMessageCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("extract") }),
  z.strictObject({
    action: z.literal("dismiss"),
    reason: z.string().trim().min(1).max(1_000),
  }),
  z.strictObject({
    action: z.literal("opt-out"),
    reason: z.string().trim().min(1).max(1_000),
  }),
]);

export type InboxMessageCommand = z.infer<typeof InboxMessageCommandSchema>;

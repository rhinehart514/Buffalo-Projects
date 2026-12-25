import { z } from "zod";

import { EventSourceRecordSchema } from "@/events/schema";
import { FUNDING_FACT_FIELDS, FUNDING_FACT_LABELS } from "@/funding/contracts";
import { DAY_MS } from "@/time/duration";

/**
 * Buffalo Inbox: organizations forward their newsletters, and anyone forwards
 * an event email, to an address on INBOX_DOMAIN, and a person's agent shares
 * a public page we don't list yet (a find). All land in one admin review
 * queue; nothing an email or a page says is published until an admin approves
 * it. Client-safe: no server imports.
 */
export const INBOX_DOMAIN = "in.buffaloprojects.com";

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

const CONTENT_RETENTION_DAYS = 30;

/** When a message's raw content, held for review and re-extraction, is purged. */
export function contentExpiresAt(received: Date): string {
  return new Date(
    received.getTime() + CONTENT_RETENTION_DAYS * DAY_MS,
  ).toISOString();
}

const httpsUrl = z.url({ protocol: /^https$/ });

/** What a shared page can be about. */
export const FIND_KINDS = [
  "event",
  "funding",
  "place-to-sell",
  "organization",
] as const;
export type FindKind = (typeof FIND_KINDS)[number];

export const MAX_FIND_NOTE_CHARS = 300;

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
  /**
   * A public page someone's agent shared. Who shared it is never stored, and
   * their note is for the reviewer only: never published, never a fact.
   */
  z.strictObject({
    kind: z.literal("find"),
    find: z.enum(FIND_KINDS),
    /** Where the page really is, after redirects. */
    url: httpsUrl,
    note: z.string().max(MAX_FIND_NOTE_CHARS).nullable(),
  }),
]);

export type InboxRoute = z.infer<typeof InboxRouteSchema>;
export type FindRoute = Extract<InboxRoute, { kind: "find" }>;

/** Stopping finds stops them for the whole site. */
export function findSiteKey(url: string): string {
  return `find:${new URL(url).hostname.replace(/^www\./, "")}`;
}

/** Opt-outs and rate limits are kept per route. */
export function routeKey(route: InboxRoute): string {
  if (route.kind === "person") {
    return `person:${route.uid}`;
  }
  if (route.kind === "find") {
    return findSiteKey(route.url);
  }
  return route.kind === "tip"
    ? TIPS_LOCAL_PART
    : `organization:${route.organizationId}`;
}

const NEEDS_REVIEW_REASONS = ["publicness", "link", "duplicate"] as const;

export type NeedsReviewReason = (typeof NEEDS_REVIEW_REASONS)[number];

/**
 * A record drafted from an email. It is the admin-event shape except that the
 * source link may be missing: an email often has no public page to cite, and
 * the reviewing admin supplies one before approval.
 */
const InboxDraftRecordSchema = z.strictObject({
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
  /** Retired with the event lineup (12/11); still stored, read so old docs parse. */
  lineup: z
    .strictObject({
      slotMinutes: z.number().int().min(1).max(30),
      startsAt: z.string(),
      endsAt: z.string().nullable(),
    })
    .nullable()
    .optional(),
  reviewedAt: z.iso.datetime().nullable(),
  reviewedBy: z.string().nullable(),
  reviewReason: z.string().nullable(),
});

export type InboxCandidate = z.infer<typeof InboxCandidateSchema>;

/** What a find's page may be quoted on: the funding facts, and a few more. */
export const FIND_FACT_FIELDS = [
  ...FUNDING_FACT_FIELDS,
  "who-can-sell",
  "when",
  "how-to-apply",
  "what-it-does",
] as const;
export type FindFactField = (typeof FIND_FACT_FIELDS)[number];

export const FIND_FACT_LABELS: Record<FindFactField, string> = {
  ...FUNDING_FACT_LABELS,
  "who-can-sell": "Who can sell",
  when: "When",
  "how-to-apply": "How to apply",
  "what-it-does": "What it does",
};

/** One line of the page, word for word, and what it answers. */
export const FindFactSchema = z.strictObject({
  field: z.enum(FIND_FACT_FIELDS),
  quote: z.string().min(8).max(400),
});
export type FindFact = z.infer<typeof FindFactSchema>;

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
  /** Finds that aren't events: what the page says, each a quote from it. */
  facts: z.array(FindFactSchema).optional(),
  /** Finds: the decision on the page itself. */
  review: z
    .strictObject({
      outcome: z.enum(["accepted", "rejected"]),
      reason: z.string(),
      by: z.string().min(1),
      at: z.iso.datetime(),
    })
    .optional(),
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
  /** Finds only: the page is worth adding. Publishes nothing. */
  z.strictObject({
    action: z.literal("accept"),
    reason: z.string().trim().min(1).max(1_000),
  }),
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

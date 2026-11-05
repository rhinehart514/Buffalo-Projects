import { z } from "zod";

import {
  ALERT_LAYERS,
  MAX_SAVED_SEARCHES,
  SavedSearchSchema,
  type AlertLayer,
  type SavedSearch,
} from "./contracts";
import type { Subscriber } from "./store";

import type { PublicSearchMode } from "@/map/publicSearch";
import type { PublicSearchIntent } from "@/map/searchContract";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EMAIL-ONLY ALERTS
// Firestore (server-owned; browsers go through /api/alerts/email):
//   alertEmailSubscriptions/{subscriberId}   EmailSubscription
// The id is an HMAC of the address (`emailSubscriberId`). Double opt-in:
// every search starts pending and is mailed only after its own confirmation
// link is clicked, because the person asking has proven nothing about the
// inbox. Unsubscribing removes the address and every search.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EMAIL_SUBSCRIPTIONS_COLLECTION = "alertEmailSubscriptions";

/** Digest subscribers from this store carry `email:<subscriberId>` as uid. */
export const EMAIL_SUBSCRIBER_PREFIX = "email:";

export const EMAIL_FREQUENCIES = ["daily", "weekly"] as const;
export type EmailFrequency = (typeof EMAIL_FREQUENCIES)[number];

/** Confirmation emails one address can receive. */
export const CONFIRMATION_LIMIT = {
  perDay: 5,
  minIntervalMs: 30_000,
} as const;

const DAY_MS = 86_400_000;
/** Unconfirmed searches older than the confirmation link are dropped. */
const PENDING_TTL_MS = 7 * DAY_MS;

export const EmailSearchSchema = SavedSearchSchema.extend({
  /** The cadence chosen with this search; it becomes the address's on confirm. */
  frequency: z.enum(EMAIL_FREQUENCIES),
  /** Null until the link in the confirmation email is clicked. */
  confirmedAt: z.iso.datetime().nullable(),
});
export type EmailSearch = z.infer<typeof EmailSearchSchema>;

export const EmailSubscriptionSchema = z.object({
  /** Null once unsubscribed: the address is deleted, only the hash id stays. */
  email: z.email().nullable(),
  /** `active` once any search was confirmed from the inbox. */
  status: z.enum(["pending", "active", "unsubscribed"]),
  frequency: z.enum(EMAIL_FREQUENCIES),
  /** Ledger time searches were checked through, as for Builders. */
  checkedThrough: z.iso.datetime().nullable(),
  searches: z.array(EmailSearchSchema).max(MAX_SAVED_SEARCHES),
  /** Epoch ms of recent confirmation emails, for the per-address limit. */
  confirmationSends: z.array(z.number()).default([]),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  unsubscribedAt: z.iso.datetime().nullable(),
});
export type EmailSubscription = z.infer<typeof EmailSubscriptionSchema>;

// eslint-disable-next-line no-control-regex -- control characters are the point
const LINK_LIKE = /https?:|www\.|@|\.[a-z]{2,}\/|[\u0000-\u001f\u007f]/iu;

export const EmailSignupSchema = z.object({
  email: z.email().max(254),
  // The words are quoted in a confirmation email to an address nobody has
  // proven yet, so they cannot carry links, addresses, or line breaks.
  query: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .refine((query) => !LINK_LIKE.test(query)),
  layers: z
    .array(z.enum(ALERT_LAYERS))
    .min(1)
    .max(ALERT_LAYERS.length)
    .transform((layers) => [...new Set(layers)]),
  frequency: z.enum(EMAIL_FREQUENCIES).default("weekly"),
  /** Honeypot: people never see it, so anything here is a bot. */
  website: z.string().max(200).optional(),
});

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const sameQuery = (left: string, right: string) =>
  left.trim().replace(/\s+/gu, " ").toLowerCase() ===
  right.trim().replace(/\s+/gu, " ").toLowerCase();

export interface SignupRequest {
  email: string;
  query: string;
  intent: PublicSearchIntent;
  mode: PublicSearchMode;
  layers: AlertLayer[];
  frequency: EmailFrequency;
  /** Id for a new search; ignored when the same words are already pending. */
  newSearchId: string;
}

export type SignupOutcome =
  /** Send a confirmation for `searchId`. */
  | { kind: "send"; searchId: string }
  /** Already confirmed: nothing to send. */
  | { kind: "already-active" }
  | { kind: "full" }
  /** The address has had enough confirmation email for now. */
  | { kind: "throttled" };

function recentSends(sends: readonly number[], nowMs: number): number[] {
  return sends.filter((sentAt) => sentAt > nowMs - DAY_MS && sentAt <= nowMs);
}

/**
 * Records a request for a search and decides whether to email a
 * confirmation. Pure: the store runs it inside a transaction. `next` is null
 * when nothing should be written.
 */
export function requestSignup(
  current: EmailSubscription | null,
  request: SignupRequest,
  now: Date,
): { next: EmailSubscription | null; outcome: SignupOutcome } {
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const base: EmailSubscription =
    current && current.status !== "unsubscribed"
      ? current
      : {
          email: null,
          status: "pending",
          frequency: request.frequency,
          checkedThrough: null,
          searches: [],
          confirmationSends: current?.confirmationSends ?? [],
          createdAt: current?.createdAt ?? nowIso,
          updatedAt: nowIso,
          unsubscribedAt: current?.unsubscribedAt ?? null,
        };
  const searches = base.searches.filter(
    (search) =>
      search.confirmedAt !== null ||
      Date.parse(search.createdAt) > nowMs - PENDING_TTL_MS,
  );
  const existing = searches.find((search) =>
    sameQuery(search.query, request.query),
  );
  if (existing?.confirmedAt && base.status === "active") {
    return { next: null, outcome: { kind: "already-active" } };
  }
  if (!existing && searches.length >= MAX_SAVED_SEARCHES) {
    return { next: null, outcome: { kind: "full" } };
  }
  const sends = recentSends(base.confirmationSends, nowMs);
  if (
    sends.length >= CONFIRMATION_LIMIT.perDay ||
    sends.some((sentAt) => sentAt > nowMs - CONFIRMATION_LIMIT.minIntervalMs)
  ) {
    return { next: null, outcome: { kind: "throttled" } };
  }
  const search: EmailSearch = existing
    ? { ...existing, frequency: request.frequency }
    : {
        id: request.newSearchId,
        query: request.query,
        intent: request.intent,
        mode: request.mode,
        layers: request.layers,
        createdAt: nowIso,
        frequency: request.frequency,
        confirmedAt: null,
      };
  return {
    next: {
      ...base,
      email: normalizeEmail(request.email),
      searches: existing
        ? searches.map((item) => (item.id === search.id ? search : item))
        : [...searches, search],
      confirmationSends: [...sends, nowMs],
      updatedAt: nowIso,
    },
    outcome: { kind: "send", searchId: search.id },
  };
}

export type ConfirmOutcome =
  | { kind: "confirmed"; search: EmailSearch }
  | { kind: "already-confirmed"; search: EmailSearch }
  /** Unsubscribed since, removed, or never existed. */
  | { kind: "missing" };

/** Activates one search from its confirmation link. */
export function confirmSearch(
  current: EmailSubscription | null,
  searchId: string,
  issuedAtMs: number,
  now: Date,
): { next: EmailSubscription | null; outcome: ConfirmOutcome } {
  const search = current?.searches.find((item) => item.id === searchId);
  if (
    !current ||
    !search ||
    current.status === "unsubscribed" ||
    !current.email ||
    // A link mailed before an unsubscribe never restarts email.
    (current.unsubscribedAt !== null &&
      Date.parse(current.unsubscribedAt) >= issuedAtMs)
  ) {
    return { next: null, outcome: { kind: "missing" } };
  }
  if (search.confirmedAt) {
    return { next: null, outcome: { kind: "already-confirmed", search } };
  }
  const nowIso = now.toISOString();
  const confirmed = { ...search, confirmedAt: nowIso };
  return {
    next: {
      ...current,
      status: "active",
      frequency: search.frequency,
      searches: current.searches.map((item) =>
        item.id === searchId ? confirmed : item,
      ),
      updatedAt: nowIso,
    },
    outcome: { kind: "confirmed", search: confirmed },
  };
}

/** Stops all email and deletes the address and every search. */
export function unsubscribeAll(
  current: EmailSubscription,
  now: Date,
): EmailSubscription {
  const nowIso = now.toISOString();
  return {
    ...current,
    email: null,
    status: "unsubscribed",
    checkedThrough: null,
    searches: [],
    updatedAt: nowIso,
    unsubscribedAt: nowIso,
  };
}

/** Removing the last confirmed search is the same as unsubscribing. */
export function removeEmailSearch(
  current: EmailSubscription,
  searchId: string,
  now: Date,
): EmailSubscription {
  const searches = current.searches.filter((search) => search.id !== searchId);
  if (!searches.some((search) => search.confirmedAt)) {
    return unsubscribeAll(current, now);
  }
  return { ...current, searches, updatedAt: now.toISOString() };
}

export function setEmailFrequency(
  current: EmailSubscription,
  frequency: EmailFrequency,
  now: Date,
): EmailSubscription {
  return { ...current, frequency, updatedAt: now.toISOString() };
}

export function emailSubscriberUid(subscriberId: string): string {
  return `${EMAIL_SUBSCRIBER_PREFIX}${subscriberId}`;
}

/** The subscriber id behind a digest uid, or null for a Builder uid. */
export function emailSubscriberIdFromUid(uid: string): string | null {
  return uid.startsWith(EMAIL_SUBSCRIBER_PREFIX)
    ? uid.slice(EMAIL_SUBSCRIBER_PREFIX.length)
    : null;
}

/**
 * The digest's view of an address: confirmed searches only, and only while
 * the address is active. Each search counts from its confirmation, so the
 * first email holds only what was posted after the person said yes.
 */
export function toDigestSubscriber(
  subscriberId: string,
  subscription: EmailSubscription,
): Subscriber | null {
  if (subscription.status !== "active" || !subscription.email) {
    return null;
  }
  const searches = subscription.searches.flatMap((search): SavedSearch[] => {
    if (!search.confirmedAt) {
      return [];
    }
    const { frequency: _frequency, confirmedAt, ...saved } = search;
    return [{ ...saved, createdAt: confirmedAt }];
  });
  if (!searches.length) {
    return null;
  }
  return {
    uid: emailSubscriberUid(subscriberId),
    preferences: {
      frequency: subscription.frequency,
      savedEventAlerts: false,
      checkedThrough: subscription.checkedThrough,
      updatedAt: subscription.updatedAt,
    },
    searches,
    savedEventIds: [],
  };
}

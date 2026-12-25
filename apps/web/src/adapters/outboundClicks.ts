import { FieldValue } from "firebase-admin/firestore";

import { findPublicEvent } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { findPublicJob } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import {
  isBrowserNavigation,
  isLikelyBot,
  isLikelyBotRequest,
} from "@/lib/botTraffic";
import { normalizeSafeUrl } from "@/lib/http/collectionUrl";
import {
  parseOutboundRequest,
  type OutboundKind,
  type OutboundRequest,
  type OutboundTarget,
} from "@/lib/outboundLinks";
import { within } from "@/lib/within";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { checkRateLimit, ipIdentifier } from "@/services/http/rateLimit";
import { todayIso } from "@/time/buffaloDate";

/** One aggregate document per listing per Buffalo calendar day. No personal data. */
export const OUTBOUND_CLICKS_COLLECTION = "outboundClicks";

/** A published listing's outbound URL plus the aggregate keys for its counter. */
export interface OutboundDestination {
  readonly kind: OutboundKind;
  readonly listingId: string;
  readonly to: OutboundTarget;
  readonly url: string;
  /** Employer for a job, host organization for an event. */
  readonly organization: string | null;
  readonly sourceId: string | null;
}

export interface OutboundLookups {
  findJob: (slug: string) => PublishedJob | null;
  findEvent: (id: string) => PublishedEvent | null;
}

/** What is published now. */
async function readOutboundLookups(): Promise<OutboundLookups> {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return {
    findJob: (slug) => findPublicJob(slug, new Date(), jobs),
    findEvent: (id) => findPublicEvent(id, events),
  };
}

function jobUrl(job: PublishedJob, to: OutboundTarget): string | null {
  const apply = job.applicationUrl ?? job.url;
  return to === "apply"
    ? apply
    : (job.source.sourceUrl ?? job.url ?? job.applicationUrl);
}

/** Where a person acts on an event: its published ticket link, else its page. */
function eventUrl(event: PublishedEvent, to: OutboundTarget): string {
  return to === "apply"
    ? (event.ticketUrl ?? event.sourceUrl)
    : event.source.canonicalUrl;
}

/**
 * Resolves a redirect target from published data only. Returns null for an
 * unknown or no-longer-current listing, or a URL that fails the safety policy,
 * so the route can never be used as an open redirect. Without lookups it loads
 * what is published now.
 */
export async function resolveOutboundDestination(
  request: OutboundRequest,
  lookups?: OutboundLookups,
): Promise<OutboundDestination | null> {
  const { findJob, findEvent } = lookups ?? (await readOutboundLookups());
  if (request.kind === "job") {
    const job = findJob(request.id);
    const url = job ? normalizeSafeUrl(jobUrl(job, request.to)) : null;
    return job && url
      ? {
          kind: "job",
          listingId: request.id,
          to: request.to,
          url,
          organization: job.employer ?? job.source.organization ?? null,
          sourceId: job.sourceId,
        }
      : null;
  }
  const event = findEvent(request.id);
  const url = event ? normalizeSafeUrl(eventUrl(event, request.to)) : null;
  return event && url
    ? {
        kind: "event",
        listingId: request.id,
        to: request.to,
        url,
        organization: event.organization.name,
        sourceId: event.source.id,
      }
    : null;
}

export { isLikelyBot };

/**
 * Whether one redirect request counts as a person's click. HEAD requests,
 * prefetches and prerenders, subresource or `fetch()` loads, and crawlers are
 * redirected like anyone else but never counted.
 *
 * A counted click must carry `Sec-Fetch-Mode: navigate`. Every current browser
 * sends it when a person follows a link; crawlers and HTTP libraries don't.
 * The user agent alone can't decide this on App Hosting, which hands the app
 * "Google" as every request's user agent: `isLikelyBotRequest` reads the user
 * agent only where the real one arrives. (Reading "Google" as a crawler
 * counted no click from 2026-11-30 to 2026-12-19.)
 *
 * It must also start on one of our own pages (`Sec-Fetch-Site: same-origin`).
 * On 2026-12-21 crawlers behaving as browsers asked for these addresses
 * directly, from thousands of connections, and 2,278 clicks were counted. A
 * person sent straight to a `/go/` address is redirected and not counted.
 */
export function isCountableClick(request: Request): boolean {
  return (
    request.headers.get("sec-fetch-mode") === "navigate" &&
    request.headers.get("sec-fetch-site") === "same-origin" &&
    isBrowserNavigation(request) &&
    !isLikelyBotRequest(request.headers)
  );
}

export function outboundClickDocId(
  destination: Pick<OutboundDestination, "kind" | "listingId">,
  day: string,
): string {
  return `${destination.kind}:${encodeURIComponent(destination.listingId)}:${day}`;
}

export interface OutboundClickIncrement {
  readonly docId: string;
  readonly kind: OutboundKind;
  readonly listingId: string;
  readonly to: OutboundTarget;
  readonly organization: string | null;
  readonly sourceId: string | null;
  readonly date: string;
}

/**
 * Decides whether a click may count. `visitor` is the connection's rate-limit
 * identifier; the limiter stores it only as a keyed hash.
 */
export type OutboundClickAdmission = (
  increment: OutboundClickIncrement,
  visitor: string,
) => Promise<boolean>;

interface RecorderDependencies {
  configured: () => boolean;
  /** Runs the count; a returned promise is awaited by the redirect, bounded. */
  schedule: (task: () => Promise<void>) => Promise<void> | void;
  /** The connection's identifier, read before the response is sent. */
  identify: (request: Request) => string;
  admit: OutboundClickAdmission;
  write: (increment: OutboundClickIncrement) => Promise<void>;
  warn: (message: string) => void;
  /** One line per counted or refused click, so the count can be audited from logs. */
  note: (outcome: "counted" | "refused") => void;
  today: () => string;
}

/**
 * Counts one outbound click before the redirect is sent, at most once per
 * connection, listing and link per day, and only within a connection's daily
 * budget of listings. Never fails the redirect, delays it by at most
 * COUNT_BUDGET_MS, and never stores a cookie, IP address or user agent.
 */
export function createOutboundClickRecorder({
  configured,
  schedule,
  identify,
  admit,
  write,
  warn,
  note,
  today,
}: RecorderDependencies) {
  return function recordOutboundClick(
    destination: OutboundDestination,
    request: Request,
  ): Promise<void> | void {
    if (!configured()) {
      return;
    }
    try {
      const visitor = identify(request);
      const date = today();
      const increment: OutboundClickIncrement = {
        docId: outboundClickDocId(destination, date),
        kind: destination.kind,
        listingId: destination.listingId,
        to: destination.to,
        organization: destination.organization,
        sourceId: destination.sourceId,
        date,
      };
      return schedule(async () => {
        try {
          if (!(await admit(increment, visitor))) {
            note("refused");
            return;
          }
          await write(increment);
          note("counted");
        } catch (error) {
          warn(error instanceof Error ? error.message : "Unknown error");
        }
      });
    } catch (error) {
      warn(error instanceof Error ? error.message : "Unknown error");
    }
  };
}

export async function writeOutboundClick(
  increment: OutboundClickIncrement,
): Promise<void> {
  await adminDb
    .collection(OUTBOUND_CLICKS_COLLECTION)
    .doc(increment.docId)
    .set(
      {
        kind: increment.kind,
        listingId: increment.listingId,
        organization: increment.organization,
        sourceId: increment.sourceId,
        date: increment.date,
        count: FieldValue.increment(1),
        targets: { [increment.to]: FieldValue.increment(1) },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
}

/**
 * One count per connection, listing and link per day, then a daily budget of
 * counted clicks per connection: a person compares a handful of listings; a
 * sweep through hundreds is not demand. Both run on the shared limiter, which
 * stores only keyed hashes of the identifier and expires them.
 */
export async function admitOutboundClick(
  increment: OutboundClickIncrement,
  visitor: string,
  check: typeof checkRateLimit = checkRateLimit,
): Promise<boolean> {
  const first = await check(
    "api.outbound-click-listing",
    `${visitor}|${increment.docId}|${increment.to}`,
  );
  if (!first.allowed) {
    return false;
  }
  return (await check("api.outbound-click-visitor-day", visitor)).allowed;
}

/**
 * The count runs before the redirect is sent. App Hosting serves from Cloud
 * Run with CPU throttled once a response is sent, so work scheduled with
 * `after()` never finished there: no click was counted from the move to
 * App Hosting on 2026-11-30 until this change.
 */
export const recordOutboundClick = createOutboundClickRecorder({
  configured: isFirebaseAdminConfigured,
  schedule: (task) => task(),
  identify: ipIdentifier,
  admit: admitOutboundClick,
  write: writeOutboundClick,
  // A tagged line, so a lost count can be found in the logs.
  warn: (message) => console.warn(`[outbound-click] not counted: ${message}`),
  // Production audit line; logger.info is dev-only.
  // eslint-disable-next-line no-console
  note: (outcome) => console.info(`[outbound-click] ${outcome}`),
  today: () => todayIso(),
});

const REDIRECT_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

interface RedirectDependencies {
  resolve: (request: OutboundRequest) => Promise<OutboundDestination | null>;
  record: (
    destination: OutboundDestination,
    request: Request,
  ) => Promise<void> | void;
  /** The longest a redirect waits on its count. */
  countBudgetMs?: number;
}

/** A slow limiter or Firestore write costs the count, never the redirect. */
const COUNT_BUDGET_MS = 1500;

/**
 * The `/go/[kind]/[id]` handler. The destination comes only from published
 * data, never from the request, so an unknown or unsafe listing gets a 404
 * instead of a redirect.
 */
export function createOutboundRedirect({
  resolve,
  record,
  countBudgetMs = COUNT_BUDGET_MS,
}: RedirectDependencies) {
  return async function GET(
    request: Request,
    context: { params: Promise<{ kind: string; id: string }> },
  ): Promise<Response> {
    const { kind, id } = await context.params;
    const parsed = parseOutboundRequest(
      kind,
      id,
      new URL(request.url).searchParams.get("to"),
    );
    const destination = parsed ? await resolve(parsed) : null;
    if (!destination) {
      return new Response("Listing not found", {
        status: 404,
        headers: {
          ...REDIRECT_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }
    if (isCountableClick(request)) {
      await within(record(destination, request), countBudgetMs);
    }
    return new Response(null, {
      status: 302,
      headers: { ...REDIRECT_HEADERS, Location: destination.url },
    });
  };
}

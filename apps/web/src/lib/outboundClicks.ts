import { FieldValue } from "firebase-admin/firestore";
import { after } from "next/server";

import {
  parseOutboundRequest,
  type OutboundKind,
  type OutboundRequest,
  type OutboundTarget,
} from "./outboundLinks";

import { findPublicEvent } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { findPublicJob } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { normalizeSafeUrl } from "@/jobs/urlSafety";
import { adminDb, isFirebaseAdminConfigured } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";
import { logger } from "@/utils/logger";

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

const PUBLISHED_LOOKUPS: OutboundLookups = {
  findJob: (slug) => findPublicJob(slug),
  findEvent: findPublicEvent,
};

function jobUrl(job: PublishedJob, to: OutboundTarget): string | null {
  // Same fields the job surface uses for its continuation and source links.
  const apply = job.applicationUrl ?? job.url;
  return to === "apply"
    ? apply
    : (job.source.sourceUrl ?? job.url ?? job.applicationUrl);
}

function eventUrl(event: PublishedEvent, to: OutboundTarget): string {
  return to === "apply" ? event.sourceUrl : event.source.canonicalUrl;
}

/**
 * Resolves a redirect target from published data only. Returns null for an
 * unknown or no-longer-current listing, or a URL that fails the safety policy,
 * so the route can never be used as an open redirect.
 */
export function resolveOutboundDestination(
  request: OutboundRequest,
  lookups: OutboundLookups = PUBLISHED_LOOKUPS,
): OutboundDestination | null {
  if (request.kind === "job") {
    const job = lookups.findJob(request.id);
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
  const event = lookups.findEvent(request.id);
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

const BOT_USER_AGENT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|monitor|curl|wget|python-requests|httpclient/i;

/** Crawlers and link unfurlers are redirected but not counted. */
export function isLikelyBot(userAgent: string | null): boolean {
  return !userAgent || BOT_USER_AGENT.test(userAgent);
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

interface RecorderDependencies {
  configured: () => boolean;
  schedule: (task: () => Promise<void>) => void;
  write: (increment: OutboundClickIncrement) => Promise<void>;
  warn: (message: string) => void;
  today: () => string;
}

/**
 * Counts one outbound click after the redirect is sent. Never blocks or
 * fails the redirect, and never sees a cookie, IP address or user agent.
 */
export function createOutboundClickRecorder({
  configured,
  schedule,
  write,
  warn,
  today,
}: RecorderDependencies) {
  return function recordOutboundClick(destination: OutboundDestination): void {
    if (!configured()) {
      return;
    }
    try {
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
      schedule(async () => {
        try {
          await write(increment);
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

export const recordOutboundClick = createOutboundClickRecorder({
  configured: isFirebaseAdminConfigured,
  schedule: after,
  write: writeOutboundClick,
  warn: (message) =>
    logger.warn("Outbound click was not counted", { error: message }),
  today: () => todayIso(),
});

const REDIRECT_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

interface RedirectDependencies {
  resolve: (request: OutboundRequest) => OutboundDestination | null;
  record: (destination: OutboundDestination) => void;
}

/**
 * The `/go/[kind]/[id]` handler. The destination comes only from published
 * data, never from the request, so an unknown or unsafe listing gets a 404
 * instead of a redirect.
 */
export function createOutboundRedirect({
  resolve,
  record,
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
    const destination = parsed ? resolve(parsed) : null;
    if (!destination) {
      return new Response("Listing not found", {
        status: 404,
        headers: {
          ...REDIRECT_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }
    if (!isLikelyBot(request.headers.get("user-agent"))) {
      record(destination);
    }
    return new Response(null, {
      status: 302,
      headers: { ...REDIRECT_HEADERS, Location: destination.url },
    });
  };
}

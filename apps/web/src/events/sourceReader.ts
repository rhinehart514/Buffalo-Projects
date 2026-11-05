import { createHash } from "node:crypto";

import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import { EventFeedSchema, type EventFeed } from "./feeds";
import type {
  EventReaderOptions,
  FeedReadResult,
  DetectedSource,
} from "./readerContract";
import {
  EVENT_SOURCE_ADAPTERS,
  EVENT_SOURCE_DISCOVERY,
} from "./sourceAdapters";
import type { EventSourcePreview } from "./sourceContracts";
import { fetchEventText } from "./sourceTransport";

export async function readEventFeed(
  feed: EventFeed,
  options: EventReaderOptions,
  prefetched?: string,
): Promise<FeedReadResult> {
  return EVENT_SOURCE_ADAPTERS[feed.format].read(feed, options, prefetched);
}

export async function detectEventSource(
  submittedUrl: string,
  options: EventReaderOptions,
): Promise<DetectedSource> {
  const pageUrl = new URL(submittedUrl);
  const text = await fetchEventText(
    pageUrl.toString(),
    [pageUrl.hostname],
    "text/calendar, text/html;q=0.9, */*;q=0.1",
    options,
  );
  for (const adapter of Object.values(EVENT_SOURCE_ADAPTERS)) {
    if (adapter.recognizes?.(text, pageUrl)) {
      const direct = await adapter.discover?.(text, pageUrl, options);
      if (direct) {
        return direct;
      }
    }
  }
  for (const adapter of EVENT_SOURCE_DISCOVERY) {
    const detected = await adapter.discover?.(text, pageUrl, options);
    if (detected) {
      return detected;
    }
  }
  throw new Error("No event source adapter accepted the page");
}

/** Stable per organization and link, so a resubmission updates one record. */
export function dataSourceId(organizationId: string, url: string): string {
  const digest = createHash("sha256")
    .update(`${organizationId}\0${url}`)
    .digest("hex");
  return `source-${digest.slice(0, 12)}`;
}

export function feedForDetectedSource(
  detected: Pick<DetectedSource, "format" | "url" | "allowedHosts">,
  identity: {
    id: string;
    organization: string;
    type: string;
    audience: string;
  },
): EventFeed {
  return EventFeedSchema.parse({
    id: identity.id,
    organization: identity.organization,
    format: detected.format,
    url: detected.url,
    allowedHosts: detected.allowedHosts,
    // Statewide and national calendars are common; keep only local or online.
    scope: "wny-or-online",
    // An organizer's own calendar is reviewed by an admin, not classified.
    relevance: "all",
    defaults: {
      eventFamily: identity.organization,
      type: identity.type,
      audience: identity.audience,
    },
  });
}

/** Detect, then read, returning the typed preview an organizer confirms. */
export async function previewEventSource(
  detected: DetectedSource,
  feed: EventFeed,
  options: EventReaderOptions,
): Promise<EventSourcePreview> {
  const aiUnavailable = feed.format === "page" && !options.run;
  const result: FeedParseResult = aiUnavailable
    ? emptyFeedResult()
    : (await readEventFeed(feed, options, detected.text)).result;
  return {
    format: feed.format,
    feedUrl: feed.url,
    detectedVia: detected.detectedVia,
    aiUnavailable,
    events: result.records.map((record) => ({
      record,
      evidence: result.evidence?.[record.id] ?? null,
    })),
    rejected: result.rejected,
    pastCount: result.pastCount,
    cancelledCount: result.cancelledCount,
    outOfScopeCount: result.outOfScopeCount,
  };
}

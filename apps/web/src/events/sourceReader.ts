import { createHash } from "node:crypto";

import { JSDOM } from "jsdom";

import {
  EventFeedSchema,
  LUMA_HOSTS,
  MEETUP_HOSTS,
  type EventFeed,
} from "./feeds";
import { emptyFeedResult, parseIcsFeed, type FeedParseResult } from "./ics";
import { hasJsonLdEvents, parseJsonLdEvents } from "./jsonLd";
import { extractPageEvents } from "./pageEvents";
import type { EventSourcePreview } from "./sourceContracts";
import { parseSquarespaceEvents } from "./squarespace";

import { fetchTextWithStatus } from "@/jobs/collectors/http";
import type { CollectorFetcher } from "@/jobs/collectors/types";
import { fetchPublic } from "@/lib/publicFetch";
import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  isOpenAiConfigured,
  type createStructuredResponse,
  type TokenUsage,
} from "@/services/openaiClient";
import { htmlToMarkdown } from "@/services/pageText";

/**
 * One reader for every event source: reviewed code feeds, admin-approved data
 * sources, and an organizer's preview all go through readEventFeed.
 */
export interface EventReaderOptions {
  now: Date;
  /** Defaults to global fetch; server routes pass publicFetcher. */
  fetcher?: CollectorFetcher;
  cache?: ExtractionCache;
  /** Injected model call; tests pass a fake, production uses OpenAI. */
  create?: typeof createStructuredResponse;
}

export interface FeedReadResult {
  result: FeedParseResult;
  extraction: { cached: boolean; usage: TokenUsage | null } | null;
}

const USER_AGENT = "BuffaloProjectsEventsCollector/1.0";
const MAX_BYTES = 4_000_000;

/**
 * For user-supplied URLs: every hop is resolved and refused if it points at a
 * private, loopback, link-local, or metadata address, then pinned to that IP.
 */
export const publicFetcher: CollectorFetcher = async (input, init) => {
  const response = await fetchPublic(input, init ?? {});
  if (!response) {
    throw new Error(
      `Refused or unreachable: ${input} (only public web addresses can be read)`,
    );
  }
  return response;
};

/** Page sources need a model; tests inject one, production needs a key. */
export function canReadPages(options: Pick<EventReaderOptions, "create">) {
  return options.create !== undefined || isOpenAiConfigured();
}

async function fetchText(
  url: string,
  allowedHosts: readonly string[],
  accept: string,
  options: EventReaderOptions,
): Promise<string> {
  const response = await fetchTextWithStatus(url, {
    allowedHosts,
    allowedHostRelation: "exact",
    userAgent: USER_AGENT,
    headers: { Accept: accept },
    // The UB calendar's 60-day ICS runs to several megabytes.
    timeoutMs: 30_000,
    maxResponseBytes: MAX_BYTES,
    fetcher: options.fetcher,
  });
  return response.text;
}

function acceptFor(format: EventFeed["format"]): string {
  return format === "ics" ? "text/calendar, */*;q=0.1" : "text/html";
}

/** Reads one source. `prefetched` reuses a body detection already fetched. */
export async function readEventFeed(
  feed: EventFeed,
  options: EventReaderOptions,
  prefetched?: string,
): Promise<FeedReadResult> {
  const text =
    prefetched ??
    (await fetchText(
      feed.url,
      feed.allowedHosts,
      acceptFor(feed.format),
      options,
    ));
  if (feed.format === "ics") {
    return { result: parseIcsFeed(text, feed, options.now), extraction: null };
  }
  if (feed.format === "squarespace") {
    return {
      result: parseSquarespaceEvents(text, feed, options.now),
      extraction: null,
    };
  }
  if (feed.format === "jsonld") {
    return {
      result: parseJsonLdEvents(text, feed, options.now),
      extraction: null,
    };
  }
  const { result, cached, usage } = await extractPageEvents({
    markdown: htmlToMarkdown(text, feed.url),
    feed,
    now: options.now,
    cache: options.cache,
    create: options.create,
  });
  return { result, extraction: { cached, usage } };
}

export interface DetectedSource {
  format: EventFeed["format"];
  url: string;
  allowedHosts: string[];
  /** Plain-language reason, shown to the organizer and the reviewing admin. */
  detectedVia: string;
  /** Body at `url`, so the preview does not fetch it twice. */
  text: string;
}

function isCalendar(text: string): boolean {
  return /^\s*BEGIN:VCALENDAR/i.test(text);
}

function withoutWww(host: string): string {
  return host.replace(/^www\./, "");
}

/** Platform feeds link events on sibling hosts (lu.ma pages, api.lu.ma feed). */
function hostsFor(feedUrl: URL, pageUrl: URL): string[] {
  const host = withoutWww(feedUrl.hostname);
  if (host === "lu.ma" || host.endsWith("luma.com") || host === "api.lu.ma") {
    return [...LUMA_HOSTS];
  }
  if (host === "meetup.com") {
    return [...MEETUP_HOSTS];
  }
  return [...new Set([feedUrl.hostname, pageUrl.hostname])];
}

/** Calendar feeds a page advertises, most specific first. */
export function calendarCandidates(html: string, pageUrl: URL): string[] {
  const candidates: string[] = [];
  const host = withoutWww(pageUrl.hostname);
  if (host === "meetup.com") {
    const group = pageUrl.pathname.split("/").filter(Boolean)[0];
    if (group) {
      candidates.push(`https://www.meetup.com/${group}/events/ical/`);
    }
  }
  if (host === "lu.ma" || host === "luma.com") {
    const calendarId =
      /"api_id"\s*:\s*"(cal-[A-Za-z0-9]+)"/.exec(html)?.[1] ??
      /\b(cal-[A-Za-z0-9]{10,})\b/.exec(html)?.[1];
    if (calendarId) {
      candidates.push(
        `https://api.lu.ma/ics/get?entity=calendar&id=${calendarId}`,
      );
    }
  }
  const { document } = new JSDOM(html, { url: pageUrl.toString() }).window;
  for (const link of document.querySelectorAll(
    'link[type="text/calendar"][href], a[href]',
  )) {
    const raw = link.getAttribute("href") ?? "";
    const isFeed =
      link.tagName === "LINK" ||
      /^webcal:/i.test(raw) ||
      /\.ics(?:$|[?#])/i.test(raw) ||
      /\/ical\/?(?:$|[?#])/i.test(raw);
    if (!isFeed) {
      continue;
    }
    try {
      const url = new URL(raw.replace(/^webcal:/i, "https:"), pageUrl);
      url.protocol = "https:";
      candidates.push(url.toString());
    } catch {
      // Ignore malformed links.
    }
  }
  return [...new Set(candidates)];
}

/**
 * Picks the most structured reader a URL supports: a calendar feed (the URL
 * itself, a platform feed, or one the page links), then schema.org Event
 * markup, then AI page reading as the fallback.
 */
export async function detectEventSource(
  submittedUrl: string,
  options: EventReaderOptions,
): Promise<DetectedSource> {
  const pageUrl = new URL(submittedUrl);
  const text = await fetchText(
    pageUrl.toString(),
    [pageUrl.hostname],
    "text/calendar, text/html;q=0.9, */*;q=0.1",
    options,
  );
  if (isCalendar(text)) {
    return {
      format: "ics",
      url: pageUrl.toString(),
      allowedHosts: hostsFor(pageUrl, pageUrl),
      detectedVia: "The link is a calendar feed (.ics).",
      text,
    };
  }
  for (const candidate of calendarCandidates(text, pageUrl).slice(0, 3)) {
    const feedUrl = new URL(candidate);
    try {
      const feedText = await fetchText(
        candidate,
        [feedUrl.hostname],
        acceptFor("ics"),
        options,
      );
      if (isCalendar(feedText)) {
        return {
          format: "ics",
          url: candidate,
          allowedHosts: hostsFor(feedUrl, pageUrl),
          detectedVia: `Found the page's calendar feed: ${candidate}`,
          text: feedText,
        };
      }
    } catch {
      // A dead candidate falls through to the next reader.
    }
  }
  if (hasJsonLdEvents(text)) {
    return {
      format: "jsonld",
      url: pageUrl.toString(),
      allowedHosts: [pageUrl.hostname],
      detectedVia: "The page publishes schema.org Event data.",
      text,
    };
  }
  return {
    format: "page",
    url: pageUrl.toString(),
    allowedHosts: [pageUrl.hostname],
    detectedVia:
      "No calendar feed or event data found, so AI reads the page and every field must quote it.",
    text,
  };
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
  const aiUnavailable = feed.format === "page" && !canReadPages(options);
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

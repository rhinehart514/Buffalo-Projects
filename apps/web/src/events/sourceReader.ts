import { createHash } from "node:crypto";

import { JSDOM } from "jsdom";

import {
  EventFeedSchema,
  LUMA_HOSTS,
  MEETUP_HOSTS,
  type EventFeed,
} from "./feeds";
import {
  emptyFeedResult,
  isMeetupFeed,
  parseIcsFeed,
  type FeedParseResult,
  type StatedLocation,
} from "./ics";
import { hasJsonLdEvents, parseJsonLdEvents } from "./jsonLd";
import {
  libCalDays,
  libCalDayUrl,
  libCalPageCount,
  parseLibCalEvents,
  readLibCalPage,
  type LibCalPage,
} from "./libcal";
import {
  LUMA_MAX_PAGES,
  lumaCalendarId,
  LumaItemsPageSchema,
  lumaItemsUrl,
  lumaLocations,
} from "./luma";
import { fillMeetupVenues, type MeetupVenueStats } from "./meetupVenues";
import { readPageEvents } from "./pageEvents";
import { parseSheasPerformances } from "./sheas";
import type { EventSourcePreview } from "./sourceContracts";
import type { SourcePageReader } from "./sourcePage";
import { parseSquarespaceEvents } from "./squarespace";
import {
  parseTribeEvents,
  readTribePage,
  TRIBE_MAX_PAGES,
  tribeFirstPageUrl,
  type TribePage,
} from "./tribe";

import { fetchTextWithStatus } from "@/jobs/collectors/http";
import type { RobotsGuard } from "@/jobs/collectors/robots";
import type { CollectorFetcher } from "@/jobs/collectors/types";
import { fetchPublic } from "@/lib/http/publicFetch";
import type { ExtractionCache } from "@/services/groundedExtraction";
import type { JevRunner, JevStats } from "@/services/jev";
import { htmlToMarkdown } from "@/services/pageText";

/**
 * One reader for every event source: reviewed code feeds, admin-approved data
 * sources, and an organizer's preview all go through readEventFeed.
 */
export interface EventReaderOptions {
  now: Date;
  /** Defaults to global fetch; server routes pass publicFetcher. */
  fetcher?: CollectorFetcher;
  /** Defaults to the process-wide robots.txt guard. */
  robots?: RobotsGuard;
  /** Jev reads "page" sources; null or absent means cached decisions only. */
  run?: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
  /**
   * The refresh reads past the calendar export: Luma's item list for each
   * event's location type and address, and each Meetup event page for its
   * venue. Absent (previews, tests of the parser alone) skips both.
   */
  /** Waits between a source's requests; tests pass a no-op. */
  sleep?: (ms: number) => Promise<void>;
  enrich?: {
    pages: SourcePageReader;
    meetup?: MeetupVenueStats;
    /** Luma calendars whose item list could not be read, with the reason. */
    lumaFailures?: string[];
  };
}

export interface FeedReadResult {
  result: FeedParseResult;
  /** For "page" sources: blocks Jev decided on, and blocks still undecided. */
  page: { blocks: number; pending: number } | null;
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
    robots: options.robots,
  });
  return response.text;
}

/**
 * Luma's own location for every upcoming item on the feed's calendar. A
 * failed read leaves the ICS reading in place (a link with coordinates is in
 * person, "Venue on Luma"); it never fails the feed.
 */
async function readLumaLocations(
  feed: EventFeed,
  options: EventReaderOptions,
): Promise<Map<string, StatedLocation> | undefined> {
  const calendarId = lumaCalendarId(feed);
  if (!calendarId) {
    return undefined;
  }
  const pages: unknown[] = [];
  let cursor: string | undefined;
  try {
    for (let index = 0; index < LUMA_MAX_PAGES; index += 1) {
      const page: unknown = JSON.parse(
        await fetchText(
          lumaItemsUrl(calendarId, cursor),
          LUMA_HOSTS,
          "application/json",
          options,
        ),
      );
      pages.push(page);
      const parsed = LumaItemsPageSchema.safeParse(page);
      cursor = parsed.success ? parsed.data.next_cursor : undefined;
      if (!parsed.success || !parsed.data.has_more || !cursor) {
        break;
      }
    }
  } catch (error) {
    options.enrich?.lumaFailures?.push(
      `${feed.id}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return lumaLocations(pages);
}

function acceptFor(format: EventFeed["format"]): string {
  if (format === "ics") {
    return "text/calendar, */*;q=0.1";
  }
  return format === "tribe" || format === "libcal" || format === "sheas"
    ? "application/json"
    : "text/html";
}

const realSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Fetches several JSON pages of one source in order, keeping the site's
 * robots.txt Crawl-delay (or a polite second) between requests.
 */
function pacedReader(feed: EventFeed, options: EventReaderOptions) {
  const sleep = options.sleep ?? realSleep;
  const delayMs = (feed.crawlDelaySeconds ?? 1) * 1000;
  let requests = 0;
  return async (url: string): Promise<string> => {
    if (requests > 0) {
      await sleep(delayMs);
    }
    requests += 1;
    return fetchText(url, feed.allowedHosts, "application/json", options);
  };
}

async function readTribePages(
  feed: EventFeed,
  options: EventReaderOptions,
  prefetched?: string,
): Promise<TribePage[]> {
  const read = pacedReader(feed, options);
  const pages = [
    readTribePage(
      prefetched ?? (await read(tribeFirstPageUrl(feed, options.now))),
    ),
  ];
  while (!feed.firstPageOnly && pages.length < TRIBE_MAX_PAGES) {
    const next = pages.at(-1)?.next_rest_url;
    if (!next) {
      break;
    }
    pages.push(readTribePage(await read(next)));
  }
  return pages;
}

async function readLibCalPages(
  feed: EventFeed,
  options: EventReaderOptions,
): Promise<LibCalPage[]> {
  const read = pacedReader(feed, options);
  const pages: LibCalPage[] = [];
  for (const day of libCalDays(feed, options.now)) {
    const first = readLibCalPage(await read(libCalDayUrl(feed, day, 1)));
    pages.push(first);
    for (let page = 2; page <= libCalPageCount(first); page += 1) {
      pages.push(readLibCalPage(await read(libCalDayUrl(feed, day, page))));
    }
  }
  return pages;
}

/** Reads one source. `prefetched` reuses a body detection already fetched. */
export async function readEventFeed(
  feed: EventFeed,
  options: EventReaderOptions,
  prefetched?: string,
): Promise<FeedReadResult> {
  if (feed.format === "tribe") {
    return {
      result: parseTribeEvents(
        await readTribePages(feed, options, prefetched),
        feed,
        options.now,
      ),
      page: null,
    };
  }
  if (feed.format === "libcal") {
    return {
      result: parseLibCalEvents(
        await readLibCalPages(feed, options),
        feed,
        options.now,
      ),
      page: null,
    };
  }
  const text =
    prefetched ??
    (await fetchText(
      feed.url,
      feed.allowedHosts,
      acceptFor(feed.format),
      options,
    ));
  if (feed.format === "sheas") {
    return {
      result: parseSheasPerformances(text, feed, options.now),
      page: null,
    };
  }
  if (feed.format === "ics") {
    const locations = options.enrich
      ? await readLumaLocations(feed, options)
      : undefined;
    const result = parseIcsFeed(text, feed, options.now, { locations });
    if (options.enrich && isMeetupFeed(feed)) {
      await fillMeetupVenues(
        result,
        options.enrich.pages,
        options.enrich.meetup,
      );
    }
    return { result, page: null };
  }
  if (feed.format === "squarespace") {
    return {
      result: parseSquarespaceEvents(text, feed, options.now),
      page: null,
    };
  }
  if (feed.format === "jsonld") {
    return {
      result: parseJsonLdEvents(text, feed, options.now),
      page: null,
    };
  }
  const { result, blocks, pending } = await readPageEvents({
    markdown: htmlToMarkdown(text, feed.url),
    feed,
    now: options.now,
    run: options.run ?? null,
    cache: options.cache,
    stats: options.stats,
  });
  return { result, page: { blocks, pending } };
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

/** Markup The Events Calendar (WordPress) leaves on every page it renders. */
const TRIBE_MARKER = /\btribe-events\b|\/wp-json\/tribe\/events\/v1/;

/**
 * A WordPress site running The Events Calendar publishes every event through
 * its public REST API, with venues and stated costs; that beats its ICS.
 */
async function detectTribeCalendar(
  html: string,
  pageUrl: URL,
  options: EventReaderOptions,
): Promise<DetectedSource | null> {
  if (!TRIBE_MARKER.test(html)) {
    return null;
  }
  const url = `${pageUrl.origin}/wp-json/tribe/events/v1/events`;
  const firstPage = tribeFirstPageUrl({ url }, options.now);
  try {
    const text = await fetchText(
      firstPage,
      [pageUrl.hostname],
      "application/json",
      options,
    );
    readTribePage(text);
    return {
      format: "tribe",
      url,
      allowedHosts: [pageUrl.hostname],
      detectedVia:
        "The site runs The Events Calendar, which publishes its events through a public API.",
      text,
    };
  } catch {
    // No readable API: fall through to the next reader.
    return null;
  }
}

/**
 * Picks the most structured reader a URL supports: a calendar feed (the URL
 * itself, a platform feed, or one the page links), then schema.org Event
 * markup, then Jev picking quoted text from the page as the fallback.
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
  const tribe = await detectTribeCalendar(text, pageUrl, options);
  if (tribe) {
    return tribe;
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
      "No calendar feed or event data found, so AI picks each detail from text quoted on the page.",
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

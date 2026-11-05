import { JSDOM } from "jsdom";

import { LUMA_HOSTS, MEETUP_HOSTS, type EventFeed } from "../feeds";
import { parseIcsFeed } from "../ics";
import {
  LUMA_MAX_PAGES,
  lumaCalendarId,
  LumaItemsPageSchema,
  lumaItemsUrl,
  lumaLocations,
} from "../luma";
import { fillMeetupVenues } from "../meetupVenues";
import type { EventSourceAdapter, EventReaderOptions } from "../readerContract";
import { completeFeed } from "../readerContract";
import { isMeetupFeed } from "../sourcePlatforms";
import { fetchEventText } from "../sourceTransport";
import type { StatedLocation } from "../venues";

async function readLumaLocations(
  feed: EventFeed,
  options: EventReaderOptions,
): Promise<{
  locations: Map<string, StatedLocation> | undefined;
  reasons: string[];
}> {
  const calendarId = lumaCalendarId(feed);
  if (!calendarId) {
    return { locations: undefined, reasons: [] };
  }
  const reasons: string[] = [];
  const pages: unknown[] = [];
  let cursor: string | undefined;
  try {
    for (let index = 0; index < LUMA_MAX_PAGES; index += 1) {
      const page: unknown = JSON.parse(
        await fetchEventText(
          lumaItemsUrl(calendarId, cursor),
          LUMA_HOSTS,
          "application/json",
          options,
        ),
      );
      pages.push(page);
      const parsed = LumaItemsPageSchema.safeParse(page);
      cursor = parsed.success ? parsed.data.next_cursor : undefined;
      if (!parsed.success) {
        reasons.push("Luma item page could not be decoded");
        break;
      }
      if (parsed.data.has_more && !cursor) {
        reasons.push("Luma item page advertises more without a cursor");
        break;
      }
      if (!parsed.data.has_more) {
        cursor = undefined;
        break;
      }
    }
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : String(error));
    options.enrich?.lumaFailures?.push(
      `${feed.id}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (cursor && pages.length >= LUMA_MAX_PAGES) {
    reasons.push("Luma item page limit reached with more remaining");
  }
  return { locations: lumaLocations(pages), reasons };
}

export function isCalendar(text: string): boolean {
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

export const icsAdapter: EventSourceAdapter = {
  format: "ics",
  discoveryOrder: 1,
  recognizes: isCalendar,
  accept: "text/calendar, */*;q=0.1",
  async read(feed, options, prefetched) {
    const text =
      prefetched ??
      (await fetchEventText(feed.url, feed.allowedHosts, this.accept, options));
    const enrichment = options.enrich
      ? await readLumaLocations(feed, options)
      : undefined;
    const result = parseIcsFeed(text, feed, options.now, {
      locations: enrichment?.locations,
    });
    if (options.enrich && isMeetupFeed(feed)) {
      await fillMeetupVenues(
        result,
        options.enrich.pages,
        options.enrich.meetup,
      );
    }
    const read = completeFeed(result);
    if (enrichment?.reasons.length) {
      read.completeness = { kind: "partial", reasons: enrichment.reasons };
    }
    return read;
  },
  async discover(html, pageUrl, options) {
    if (isCalendar(html)) {
      return {
        format: "ics",
        url: pageUrl.toString(),
        allowedHosts: hostsFor(pageUrl, pageUrl),
        detectedVia: "The link is a calendar feed (.ics).",
        text: html,
      };
    }
    for (const candidate of calendarCandidates(html, pageUrl).slice(0, 3)) {
      const feedUrl = new URL(candidate);
      try {
        const text = await fetchEventText(
          candidate,
          [feedUrl.hostname],
          this.accept,
          options,
        );
        if (isCalendar(text)) {
          return {
            format: "ics",
            url: candidate,
            allowedHosts: hostsFor(feedUrl, pageUrl),
            detectedVia: `Found the page's calendar feed: ${candidate}`,
            text,
          };
        }
      } catch {
        /* A dead candidate falls through to the next reader. */
      }
    }
    return null;
  },
};

import type { EventFeed } from "../feeds";
import type {
  EventSourceAdapter,
  EventReaderOptions,
  DetectedSource,
} from "../readerContract";
import { completeFeed } from "../readerContract";
import { fetchEventText, pacedReader } from "../sourceTransport";
import {
  parseTribeEvents,
  readTribePage,
  TRIBE_MAX_PAGES,
  tribeFirstPageUrl,
  type TribePage,
} from "../tribe";

async function readTribePages(
  feed: EventFeed,
  options: EventReaderOptions,
  prefetched?: string,
): Promise<TribePage[]> {
  const read = pacedReader(feed, options, prefetched !== undefined);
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
    const text = await fetchEventText(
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

export const tribeAdapter: EventSourceAdapter = {
  format: "tribe",
  discoveryOrder: 0,
  accept: "application/json",
  discover: detectTribeCalendar,
  async read(feed, options, prefetched) {
    const pages = await readTribePages(feed, options, prefetched);
    const read = completeFeed(parseTribeEvents(pages, feed, options.now));
    if (!feed.firstPageOnly && pages.at(-1)?.next_rest_url) {
      read.completeness = {
        kind: "partial",
        reasons: [
          `${TRIBE_MAX_PAGES}-page limit reached with a next page remaining`,
        ],
      };
    }
    return read;
  },
};

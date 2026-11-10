import { JSDOM } from "jsdom";

import type { FeedParseResult } from "../feedResult";
import type { EventFeed } from "../feeds";
import { parseJsonLdEvents, hasJsonLdEvents } from "../jsonLd";
import type { EventReaderOptions, EventSourceAdapter } from "../readerContract";
import { completeFeed } from "../readerContract";
import { hostAllowed } from "../sourcePlatforms";
import { fetchEventText } from "../sourceTransport";

/** A venue's list links to its own structured event pages, never ticket sites. */
async function readLinkedJsonLd(
  html: string,
  feed: EventFeed,
  options: EventReaderOptions,
): Promise<FeedParseResult> {
  const { document } = new JSDOM(html, { url: feed.url }).window;
  const urls = new Set<string>();
  for (const link of document.querySelectorAll(feed.eventLinkSelector!)) {
    const href = link.getAttribute("href");
    if (!href) {
      continue;
    }
    const url = new URL(href, feed.url);
    url.hash = "";
    if (url.protocol === "https:" && hostAllowed(url.toString(), feed)) {
      urls.add(url.toString());
    }
  }
  if (urls.size === 0 || urls.size > (feed.maxEvents ?? 150)) {
    throw new Error(
      `Event link list is empty or exceeds its cap (${urls.size})`,
    );
  }
  const pages: string[] = [];
  const descriptions = new Map<string, string>();
  for (const url of urls) {
    await (
      options.sleep ??
      ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
    )((feed.crawlDelaySeconds ?? 1) * 1000);
    const page = await fetchEventText(
      url,
      feed.allowedHosts,
      "text/html",
      options,
    );
    if (!hasJsonLdEvents(page)) {
      throw new Error(`Event page no longer publishes Event JSON-LD: ${url}`);
    }
    if (feed.eventDescriptionSelector) {
      const detail = new JSDOM(page).window.document;
      const description = detail
        .querySelector(feed.eventDescriptionSelector)
        ?.innerHTML.trim();
      if (description) {
        descriptions.set(url, description);
      }
    }
    pages.push(page);
  }
  return parseJsonLdEvents(pages, feed, options.now, descriptions);
}

export const jsonldAdapter: EventSourceAdapter = {
  format: "jsonld",
  accept: "text/html",
  discover(html, pageUrl) {
    return hasJsonLdEvents(html)
      ? {
          format: "jsonld",
          url: pageUrl.toString(),
          allowedHosts: [pageUrl.hostname],
          detectedVia: "The page publishes schema.org Event data.",
          text: html,
        }
      : null;
  },
  async read(feed, options, prefetched) {
    const text =
      prefetched ??
      (await fetchEventText(feed.url, feed.allowedHosts, this.accept, options));
    return completeFeed(
      feed.eventLinkSelector
        ? await readLinkedJsonLd(text, feed, options)
        : parseJsonLdEvents(text, feed, options.now),
    );
  },
};

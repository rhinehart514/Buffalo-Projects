import { parseJsonLdEvents, hasJsonLdEvents } from "../jsonLd";
import type { EventSourceAdapter } from "../readerContract";
import { completeFeed } from "../readerContract";
import { fetchEventText } from "../sourceTransport";

export const jsonldAdapter: EventSourceAdapter = {
  format: "jsonld",
  discoveryOrder: 2,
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
    return completeFeed(parseJsonLdEvents(text, feed, options.now));
  },
};

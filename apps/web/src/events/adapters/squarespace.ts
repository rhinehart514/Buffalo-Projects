import type { EventSourceAdapter } from "../readerContract";
import { completeFeed } from "../readerContract";
import { fetchEventText } from "../sourceTransport";
import { parseSquarespaceEvents } from "../squarespace";

export const squarespaceAdapter: EventSourceAdapter = {
  format: "squarespace",
  accept: "text/html",

  async read(feed, options, prefetched) {
    const text =
      prefetched ??
      (await fetchEventText(feed.url, feed.allowedHosts, this.accept, options));
    return completeFeed(parseSquarespaceEvents(text, feed, options.now));
  },
};

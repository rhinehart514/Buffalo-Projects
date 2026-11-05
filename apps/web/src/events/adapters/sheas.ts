import type { EventSourceAdapter } from "../readerContract";
import { completeFeed } from "../readerContract";
import { parseSheasPerformances } from "../sheas";
import { fetchEventText } from "../sourceTransport";

export const sheasAdapter: EventSourceAdapter = {
  format: "sheas",
  accept: "application/json",

  async read(feed, options, prefetched) {
    const text =
      prefetched ??
      (await fetchEventText(feed.url, feed.allowedHosts, this.accept, options));
    return completeFeed(parseSheasPerformances(text, feed, options.now));
  },
};

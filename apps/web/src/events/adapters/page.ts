import { readPageEvents } from "../pageEvents";
import type { EventSourceAdapter } from "../readerContract";
import { fetchEventText } from "../sourceTransport";

import { htmlToMarkdown } from "@/services/pageText";

export const pageAdapter: EventSourceAdapter = {
  format: "page",
  discoveryOrder: 3,
  accept: "text/html",
  discover(html, pageUrl) {
    return {
      format: "page",
      url: pageUrl.toString(),
      allowedHosts: [pageUrl.hostname],
      detectedVia:
        "No calendar feed or event data found, so AI picks each detail from text quoted on the page.",
      text: html,
    };
  },
  async read(feed, options, prefetched) {
    const text =
      prefetched ??
      (await fetchEventText(feed.url, feed.allowedHosts, this.accept, options));
    const { result, blocks, pending } = await readPageEvents({
      markdown: htmlToMarkdown(text, feed.url),
      feed,
      now: options.now,
      run: options.run ?? null,
      cache: options.cache,
      stats: options.stats,
    });
    return {
      result,
      page: { blocks, pending },
      completeness:
        pending > 0
          ? {
              kind: "partial",
              reasons: [`${pending} blocks awaiting a decision`],
            }
          : { kind: "complete" },
    };
  },
};

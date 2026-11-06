import type { EventFeed } from "../feeds";
import {
  LIBCAL_PAGE_SIZE,
  libCalDays,
  libCalDayUrl,
  libCalPageCount,
  parseLibCalEvents,
  readLibCalPage,
  type LibCalPage,
} from "../libcal";
import type { EventSourceAdapter, EventReaderOptions } from "../readerContract";
import { completeFeed } from "../readerContract";
import { pacedReader } from "../sourceTransport";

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

export const libcalAdapter: EventSourceAdapter = {
  format: "libcal",
  accept: "application/json",
  async read(feed, options) {
    const pages = await readLibCalPages(feed, options);
    const read = completeFeed(parseLibCalEvents(pages, feed, options.now));
    const partial = pages.some(
      (page) => page.total_results > libCalPageCount(page) * LIBCAL_PAGE_SIZE,
    );
    if (partial) {
      read.completeness = {
        kind: "partial",
        reasons: ["LibCal day exceeds the page limit"],
      };
    }
    return read;
  },
};

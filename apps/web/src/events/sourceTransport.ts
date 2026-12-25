import type { EventFeed } from "./feeds";
import type { EventReaderOptions } from "./readerContract";

import { fetchTextWithStatus } from "@/lib/http/collectionTransport";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { fetchPublic } from "@/lib/http/publicFetch";

/** Sites match their robots.txt rules against this name. */
export const EVENTS_USER_AGENT = "BuffaloProjectsEventsCollector/1.0";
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

export async function fetchEventText(
  url: string,
  allowedHosts: readonly string[],
  accept: string,
  options: EventReaderOptions,
): Promise<string> {
  const response = await fetchTextWithStatus(url, {
    allowedHosts,
    allowedHostRelation: "exact",
    userAgent: EVENTS_USER_AGENT,
    headers: { Accept: accept },
    // The UB calendar's 60-day ICS runs to several megabytes.
    timeoutMs: 30_000,
    maxResponseBytes: MAX_BYTES,
    fetcher: options.fetcher,
    robots: options.robots,
  });
  return response.text;
}

const realSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Fetches several JSON pages of one source in order, keeping the site's
 * robots.txt Crawl-delay (or a polite second) between requests.
 */
export function pacedReader(
  feed: EventFeed,
  options: EventReaderOptions,
  prefetched = false,
) {
  const sleep = options.sleep ?? realSleep;
  const delayMs = (feed.crawlDelaySeconds ?? 1) * 1000;
  let requests = prefetched ? 1 : 0;
  return async (url: string): Promise<string> => {
    if (requests > 0) {
      await sleep(delayMs);
    }
    requests += 1;
    return fetchEventText(url, feed.allowedHosts, "application/json", options);
  };
}

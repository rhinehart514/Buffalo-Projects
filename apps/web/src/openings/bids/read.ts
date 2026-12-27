import "server-only";

import { unstable_cache } from "next/cache";

import type { Opening } from "../contracts";

import {
  BID_PAGES,
  type BidListing,
  parseEcwa,
  parseErie,
  parseSewer,
} from "./parse";

import { fetchTextWithStatus } from "@/lib/http/collectionTransport";
import { markOf } from "@/lib/markOf";
import { isMissingCacheContext } from "@/lib/publicReadCache";
import { uncachedRead, type TimedRead } from "@/publicRecords/timedRead";
import { todayIso } from "@/time/buffaloDate";

/** Someone is waiting: the most one source may take, all requests together. */
const TIMEOUT_MS = 6_000;
const HOUR_S = 3_600;

const SOURCES = [
  { name: "erie", url: BID_PAGES.erie, parse: parseErie },
  { name: "ecwa", url: BID_PAGES.ecwa, parse: parseEcwa },
  { name: "sewer", url: BID_PAGES.sewer, parse: parseSewer },
] as const;

/**
 * As `publicRecords/cachedRead.ts` does it: an answer twice its age is read
 * again on the spot, so a source that is down says so.
 */
const cachedRead: TimedRead = async (key, seconds, load) => {
  try {
    const kept = await unstable_cache(
      () => uncachedRead(key, seconds, load),
      ["open-bids-v1", ...key],
      { revalidate: seconds, tags: ["open-bids"] },
    )();
    if (Date.now() - Date.parse(kept.checkedAt) <= seconds * 2_000) {
      return kept;
    }
  } catch (error) {
    if (!(error instanceof Error) || !isMissingCacheContext(error)) {
      throw error;
    }
  }
  return uncachedRead(key, seconds, load);
};

/** The shared transport checks robots.txt before it asks for the page. */
const fetchPage = async (url: string) =>
  (
    await fetchTextWithStatus(url, {
      allowedHosts: [new URL(url).hostname],
      allowedHostRelation: "exact",
      timeoutMs: TIMEOUT_MS,
      retries: 0,
    })
  ).text;

/**
 * The transport's timeout covers only the page: its robots.txt read and its
 * waits on a 429 run longer, and one stuck agency would hold back the others.
 */
async function withDeadline<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`no answer in ${TIMEOUT_MS}ms`)),
      TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

const opening = (
  source: string,
  listing: BidListing,
  checkedAt: string,
): Opening => ({
  key: `bid:${markOf(16, source, listing.id)}`,
  kind: "bid",
  title: listing.title,
  organization: listing.organization,
  url: null,
  sourceUrl: listing.sourceUrl,
  facts: [
    `${listing.says}. Read the full request first`,
    ...(listing.department ? [`Department: ${listing.department}`] : []),
  ],
  closesOn: listing.closesOn,
  checkedAt,
});

export interface OpenBids {
  readonly bids: Opening[];
  /** How many sources were read, of how many asked. */
  readonly answered: number;
  readonly asked: number;
}

/** Where a test puts its own pages and cache. */
export interface BidReads {
  readonly fetchText?: (url: string) => Promise<string>;
  readonly read?: TimedRead;
}

/** What is open today, soonest first. */
export async function readBidSources(
  now: Date,
  { fetchText = fetchPage, read = cachedRead }: BidReads = {},
): Promise<OpenBids> {
  const today = todayIso(now);
  const results = await Promise.all(
    SOURCES.map(async ({ name, url, parse }) => {
      try {
        const { value, checkedAt } = await read([name], HOUR_S, async () =>
          parse(await withDeadline(fetchText(url))),
        );
        return value
          .filter(({ closesOn }) => closesOn >= today)
          .map((listing) => opening(name, listing, checkedAt));
      } catch (error) {
        console.error(
          `[open-bids] ${name} could not be read`,
          error instanceof Error ? error.message : "unknown error",
        );
        return null;
      }
    }),
  );
  const answered = results.filter((each) => each !== null);
  return {
    bids: answered
      .flat()
      .sort((a, b) => (a.closesOn ?? "").localeCompare(b.closesOn ?? "")),
    answered: answered.length,
    asked: SOURCES.length,
  };
}

/** Public work open now, and whether every agency's page could be read. */
export async function readOpenBids(
  now: Date,
  reads?: BidReads,
): Promise<{ bids: Opening[]; whole: boolean }> {
  const { bids, answered, asked } = await readBidSources(now, reads);
  return { bids, whole: answered === asked };
}

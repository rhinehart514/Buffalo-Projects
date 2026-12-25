import "server-only";

import { unstable_cache } from "next/cache";

import {
  loadArtsAwards,
  searchArtsAwards,
  type ArtsAwards,
  type ArtsAwardsQuery,
} from "./arts";
import type { CityRecords } from "./city/contracts";
import { readCityRecords, type CityRecordsQuery } from "./city/read";
import { socrataClient } from "./socrata";
import { BUFFALO_HOST } from "./sources";
import { uncachedRead, type TimedRead } from "./timedRead";

import { isMissingCacheContext } from "@/lib/publicReadCache";

/** Someone is waiting on these reads. */
const TIMEOUT_MS = 6_000;

/**
 * Keeps an answer for `seconds`. Next serves an expired answer while it reads
 * again, and goes on serving it if that read fails; here one twice its age is
 * read again on the spot, so a source that is down says so.
 */
const cachedRead: TimedRead = async (key, seconds, load) => {
  try {
    const kept = await unstable_cache(
      () => uncachedRead(key, seconds, load),
      ["public-records-v1", ...key],
      { revalidate: seconds, tags: ["public-records"] },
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

type OptedOut = (name: string) => boolean;

/** The shared read for the page, the API and the MCP tool. */
export async function lookUpCityRecords(
  query: CityRecordsQuery,
  optedOut: OptedOut,
): Promise<CityRecords> {
  return readCityRecords(query, {
    buffalo: socrataClient(fetch, {
      host: BUFFALO_HOST,
      timeoutMs: TIMEOUT_MS,
    }),
    read: cachedRead,
    optedOut,
  });
}

/** The shared read for the page, the API and the MCP tool. */
export async function findArtsAwards(
  query: ArtsAwardsQuery,
  optedOut: OptedOut,
): Promise<ArtsAwards> {
  return searchArtsAwards(await artsAwards(), query, optedOut);
}

async function artsAwards() {
  try {
    return await loadArtsAwards(
      socrataClient(fetch, {
        appToken: process.env["SOCRATA_APP_TOKEN"],
        timeoutMs: TIMEOUT_MS * 2,
      }),
      cachedRead,
    );
  } catch (error) {
    console.error(
      "[public-records] arts awards did not answer",
      error instanceof Error ? error.message : "unknown error",
    );
    return null;
  }
}

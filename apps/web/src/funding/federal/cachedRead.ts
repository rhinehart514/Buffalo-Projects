import "server-only";

import { unstable_cache } from "next/cache";

import type { FundingSnapshot } from "./contracts";
import { loadFundingSnapshot } from "./read";

/** Federal sources change daily at most; read them twice a day. */
export const FUNDING_REVALIDATE_SECONDS = 43_200;

const cached = unstable_cache(
  async () => {
    const snapshot = await loadFundingSnapshot(fetch);
    if (snapshot.sources.every((source) => !source.ok)) {
      // Throwing keeps a total outage out of the cache, so the next read retries.
      throw new Error("Neither federal source answered");
    }
    return snapshot;
  },
  ["federal-funding-snapshot-v1"],
  { revalidate: FUNDING_REVALIDATE_SECONDS, tags: ["federal-funding"] },
);

function isMissingCacheContext(error: Error): boolean {
  return /incrementalCache missing|static generation store missing/u.test(
    error.message,
  );
}

/** The shared read for the page and the MCP tools. */
export async function readFundingSnapshot(): Promise<FundingSnapshot | null> {
  try {
    return await cached();
  } catch (error) {
    if (error instanceof Error && isMissingCacheContext(error)) {
      return loadFundingSnapshot(fetch);
    }
    console.error("[funding] federal read failed", error);
    return null;
  }
}

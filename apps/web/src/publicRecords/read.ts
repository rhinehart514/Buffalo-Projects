import { publicRecordCounts, type PublicRecordCounts } from "./counts";
import {
  namedPublicRecordsOpen,
  searchFilings,
  type Filings,
  type FilingsQuery,
} from "./filings";
import {
  PublicRecordsSnapshotSchema,
  type PublicRecordsSnapshot,
} from "./schema";

import { readBundledSnapshot } from "@/data/bundledSnapshots";

let cached: { snapshot: PublicRecordsSnapshot | null } | undefined;

/**
 * The public-records snapshot this build ships with, or null when the build
 * has none. It is optional: the daily refresh writes it only with
 * PUBLIC_RECORDS_REFRESH=1, and pages leave the section out without it.
 */
function publishedPublicRecords(): PublicRecordsSnapshot | null {
  if (!cached) {
    try {
      cached = {
        snapshot: readBundledSnapshot(
          "publicRecords",
          PublicRecordsSnapshotSchema,
        ),
      };
    } catch (error) {
      console.warn(
        `Public records snapshot unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      cached = { snapshot: null };
    }
  }
  return cached.snapshot;
}

/** The region-level counts for this build, or null without a snapshot. */
export function publishedPublicRecordCounts(): PublicRecordCounts | null {
  const snapshot = publishedPublicRecords();
  return snapshot ? publicRecordCounts(snapshot) : null;
}

/**
 * The records by name, the one read behind the page, the API and the MCP
 * tool: null while the gate is off or when this build has no snapshot.
 */
export function publishedFilings(
  query: FilingsQuery,
  optedOut: (name: string) => boolean,
  now?: Date,
): Filings | null {
  const snapshot = namedPublicRecordsOpen() ? publishedPublicRecords() : null;
  return snapshot ? searchFilings(snapshot, query, optedOut, now) : null;
}

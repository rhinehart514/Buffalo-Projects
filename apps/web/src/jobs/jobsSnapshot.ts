import "server-only";

import { jobsSnapshotFrom, type JobsSnapshot } from "./organizationRecord";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";

import {
  EMPTY_ORGANIZATION_RECORD_READ,
  ensureOrganizationRecord,
} from "@/organizationRecord/said";

let last: JobsSnapshot = jobsSnapshotFrom(
  PUBLISHED_JOBS_SNAPSHOT,
  EMPTY_ORGANIZATION_RECORD_READ,
);

/**
 * The one way to get the openings to read. Load it once at the entry (a page,
 * a route, a tool) and pass it down: every read of jobs takes it. What
 * Organizations said is kept for a minute, so calling this again is cheap.
 */
export async function readJobsSnapshot(): Promise<JobsSnapshot> {
  last = jobsSnapshotFrom(
    PUBLISHED_JOBS_SNAPSHOT,
    await ensureOrganizationRecord(),
  );
  return last;
}

/**
 * What `readJobsSnapshot` last returned on this instance, however old. Only
 * for the two reads whose callers still ask without loading: `readKept` from
 * projectRecord/addedStore.ts and `readPublishedBuffalo`.
 */
export function lastJobsSnapshot(): JobsSnapshot {
  return last;
}

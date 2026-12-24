import "server-only";

import { jobsSnapshotFrom, type JobsSnapshot } from "./organizationRecord";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";

import { ensureOrganizationRecord } from "@/organizationRecord/said";

/**
 * The one way to get the openings to read. Load it once at the entry (a page,
 * a route, a tool) and pass it down: every read of jobs takes it. What
 * Organizations said is kept for a minute, so calling this again is cheap.
 */
export async function readJobsSnapshot(): Promise<JobsSnapshot> {
  return jobsSnapshotFrom(
    PUBLISHED_JOBS_SNAPSHOT,
    await ensureOrganizationRecord(),
  );
}

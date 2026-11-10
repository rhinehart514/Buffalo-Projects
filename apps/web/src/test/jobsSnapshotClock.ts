import { afterAll, vi } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

/** An hour after the committed jobs snapshot was generated. */
export const JOBS_SNAPSHOT_READ_AT = new Date(
  Date.parse(PUBLISHED_JOBS_SNAPSHOT.generatedAt) + 3_600_000,
);

/**
 * Reads the committed jobs snapshot at its own time. Jobs drop out of public
 * reads 14 days after their last check, so a test that reads the committed
 * snapshot with the real clock starts seeing zero jobs two weeks after the
 * last snapshot commit. Call at module scope, before anything reads jobs.
 */
export function pinClockToJobsSnapshot(): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(JOBS_SNAPSHOT_READ_AT);
  afterAll(() => {
    vi.useRealTimers();
  });
}

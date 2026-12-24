import "server-only";

import { openJobsSummary, type OpenJobsSummary } from "./openJobsData";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { jobHistory } from "@/jobs/history/jobHistoryLedger";
import { jobScope } from "@/jobs/jobScope";
import type { PublicJob } from "@/jobs/publicJobSchema";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { readPublicJobs } from "@/jobs/read";
import { toPublicJob } from "@/jobs/searchHelpers";

export interface LiveOpenJob {
  job: PublicJob;
  scope: "wny" | "remote-us";
}

/** The jobs the API serves right now, as API records, with their scope. */
export function liveOpenJobs(
  snapshot: PublishedJobsSnapshot,
  now: Date = new Date(),
): LiveOpenJob[] {
  const { generatedAt } = snapshot;
  return readPublicJobs(now, snapshot).jobs.map((posting) => ({
    job: toPublicJob(posting, jobFirstSeenAt(posting, generatedAt)),
    scope: jobScope(posting) === "remote-us" ? "remote-us" : "wny",
  }));
}

export function liveOpenJobsSummary(
  snapshot: PublishedJobsSnapshot,
  now: Date = new Date(),
): OpenJobsSummary {
  // The sources we read; an Organization posting its own jobs is not one.
  const { sourceRuns, generatedAt } = PUBLISHED_JOBS_SNAPSHOT;
  return openJobsSummary({
    history: jobHistory(),
    live: liveOpenJobs(snapshot, now),
    asOf: generatedAt,
    sources: {
      total: sourceRuns.length,
      healthy: sourceRuns.filter((run) => run.status === "healthy").length,
    },
  });
}

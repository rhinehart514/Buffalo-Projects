import "server-only";

import { openJobsSummary, type OpenJobsSummary } from "./openJobsData";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { jobHistory } from "@/changes/jobHistoryLedger";
import { jobScope } from "@/jobs/jobScope";
import { readPublicJobs } from "@/jobs/publicIndex";
import type { PublicJob } from "@/jobs/publicJobSchema";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { toPublicJob } from "@/jobs/searchHelpers";

export interface LiveOpenJob {
  job: PublicJob;
  scope: "wny" | "remote-us";
}

/** The jobs the API serves right now, as API records, with their scope. */
export function liveOpenJobs(now: Date = new Date()): LiveOpenJob[] {
  const generatedAt = PUBLISHED_JOBS_SNAPSHOT.generatedAt;
  return readPublicJobs(now).jobs.map((posting) => ({
    job: toPublicJob(posting, jobFirstSeenAt(posting, generatedAt)),
    scope: jobScope(posting) === "remote-us" ? "remote-us" : "wny",
  }));
}

export function liveOpenJobsSummary(now: Date = new Date()): OpenJobsSummary {
  const { sourceRuns, generatedAt } = PUBLISHED_JOBS_SNAPSHOT;
  return openJobsSummary({
    history: jobHistory(),
    live: liveOpenJobs(now),
    asOf: generatedAt,
    sources: {
      total: sourceRuns.length,
      healthy: sourceRuns.filter((run) => run.status === "healthy").length,
    },
  });
}

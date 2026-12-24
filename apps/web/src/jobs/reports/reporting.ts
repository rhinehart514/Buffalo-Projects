import { jobReportStore } from "./firestore";
import { findReportedJob } from "./published";
import { jobReportSalt } from "./store";
import type { JobReportSubmitDependencies } from "./submit";

import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { enforce } from "@/services/http/rateLimit";

export function publicJobReporting(): JobReportSubmitDependencies & {
  limit: (identifier: string) => Promise<Response | null>;
} {
  return {
    limit: (identifier) => enforce("api.job-report-public", identifier),
    findJob: (jobId) =>
      readJobsSnapshot().then((snapshot) =>
        findReportedJob(jobId, new Date(), snapshot),
      ),
    save: (record) => jobReportStore.save(record),
    salt: () => jobReportSalt(),
    now: () => new Date(),
  };
}

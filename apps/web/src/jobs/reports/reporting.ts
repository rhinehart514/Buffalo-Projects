import { jobReportStore } from "./firestore";
import { findReportedJob } from "./published";
import { jobReportSalt } from "./store";
import type { JobReportSubmitDependencies } from "./submit";

import { enforce } from "@/services/http/rateLimit";

export function publicJobReporting(): JobReportSubmitDependencies & {
  limit: (identifier: string) => Promise<Response | null>;
} {
  return {
    limit: (identifier) => enforce("api.job-report-public", identifier),
    findJob: (jobId) => findReportedJob(jobId),
    save: (record) => jobReportStore.save(record),
    salt: () => jobReportSalt(),
    now: () => new Date(),
  };
}

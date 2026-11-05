import { jobReportStore } from "@/jobs/reports/firestore";
import {
  createJobReportHandler,
  reportRequestChannel,
} from "@/jobs/reports/http";
import { findReportedJob } from "@/jobs/reports/published";
import { jobReportSalt } from "@/jobs/reports/store";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { getSiteUrl } from "@/utils/env";

export const runtime = "nodejs";

export const POST = createJobReportHandler({
  channel: (request) =>
    reportRequestChannel(
      request,
      getSiteUrl(),
      process.env.NODE_ENV === "production",
    ),
  identify: ipIdentifier,
  limit: (identifier) => enforce("api.job-report-public", identifier),
  findJob: (jobId) => findReportedJob(jobId),
  save: (record) => jobReportStore.save(record),
  salt: () => jobReportSalt(),
  now: () => new Date(),
});

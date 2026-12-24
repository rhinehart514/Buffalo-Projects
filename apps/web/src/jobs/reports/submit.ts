import type {
  JobReportChannel,
  JobReportInput,
  JobReportRecord,
} from "./schema";
import { hashReporter } from "./store";

/** The published job a report points at, as the server resolves it. */
export interface ReportedJob {
  /** The job page slug; stored as the report's `jobId` whatever the caller sent. */
  slug: string;
  recordId: string | null;
  employer: string;
  sourceId: string;
  sourceOrganization: string | null;
}

/** What storing a report needs, shared by the HTTP endpoint and the MCP tool. */
export interface JobReportSubmitDependencies {
  findJob: (jobId: string) => ReportedJob | null | Promise<ReportedJob | null>;
  save: (record: JobReportRecord) => Promise<void>;
  salt: () => string;
  now: () => Date;
}

export type JobReportOutcome =
  | { kind: "received"; jobId: string }
  | { kind: "not-found"; error: string }
  | { kind: "unavailable"; error: string };

/**
 * Stores one report parsed by `JobReportInputSchema`. The caller has already
 * spent the reporter's rate-limit budget. Employer and source come from the
 * published snapshot, never from the caller; a filled honeypot is answered
 * like a person and stores nothing.
 */
export async function submitJobReport(
  input: JobReportInput,
  reporter: { identifier: string; channel: JobReportChannel },
  deps: JobReportSubmitDependencies,
): Promise<JobReportOutcome> {
  if (input.website) {
    return { kind: "received", jobId: input.jobId };
  }
  const job = await deps.findJob(input.jobId);
  if (!job) {
    return { kind: "not-found", error: "We could not find that listing." };
  }
  try {
    await deps.save({
      jobId: job.slug,
      jobRecordId: job.recordId,
      employer: job.employer,
      sourceId: job.sourceId,
      sourceOrganization: job.sourceOrganization,
      reason: input.reason,
      note: input.note,
      createdAt: deps.now().toISOString(),
      ipHash: hashReporter(reporter.identifier, deps.salt()),
      channel: reporter.channel,
    });
  } catch {
    return { kind: "unavailable", error: "Your report could not be saved." };
  }
  return { kind: "received", jobId: job.slug };
}

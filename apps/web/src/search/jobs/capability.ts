import { searchJobsMcpInputSchema } from "@buffalo/schema";

import {
  answerJob,
  answerJobSources,
  answerJobsSearch,
  getJobMcpInputSchema,
  getJobMcpOutputSchema,
  listJobSourcesMcpInputSchema,
  listJobSourcesMcpOutputSchema,
  reportJobIssueMcpInputSchema,
  reportJobIssueMcpOutputSchema,
  searchJobsMcpOutputSchema,
} from "./agentJobs";

import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { JOB_REPORT_INVALID_MESSAGE } from "@/jobs/reports/http";
import { publicJobReporting } from "@/jobs/reports/reporting";
import {
  JobReportInputSchema,
  type JobReportChannel,
} from "@/jobs/reports/schema";
import {
  submitJobReport,
  type JobReportSubmitDependencies,
} from "@/jobs/reports/submit";
import { CannotCall, defineCapability } from "@/kernel/contract";
import type { PublicSearchJev } from "@/search/publicSearchJev";

/** Where a report is kept, and how many one address may file. */
export interface JobReporting extends JobReportSubmitDependencies {
  /** A 429 or 503 when the caller is over budget, else null. */
  readonly limit: (identifier: string) => Promise<Response | null>;
}

export interface JobsCapabilityOptions {
  /** Jev access for interpreting plain-language queries. */
  readonly jev?: PublicSearchJev | undefined;
  readonly reporting?: (() => JobReporting) | undefined;
  /** Which door a report came through, kept with it. */
  readonly channel?: JobReportChannel;
}

/** Jobs, read and reported; a test hands in its own model and report store. */
export function jobsCapabilities({
  jev,
  reporting = publicJobReporting,
  channel = "api",
}: JobsCapabilityOptions = {}) {
  const search = defineCapability({
    name: "search_jobs",
    title: "Search Buffalo and Western New York jobs",
    about:
      'Search the free Buffalo Projects index of active Western New York job, internship, apprenticeship, civil-service, training, contract, and temporary openings. Describe what the person wants in `query`, in plain language; the result\'s `interpreted` shows the filters it was understood as, so you can correct them with explicit filters. Returns source-backed facts and canonical application links, plus `employers`: who posts the most of everything that matched, so one call answers who is hiring. For a short list, pass coverageDetail: "compact" to keep the coverage block small. Use non-identifying criteria only.',
    by: "Buffalo Projects",
    effect: "reads",
    path: "/jobs",
    input: searchJobsMcpInputSchema,
    output: searchJobsMcpOutputSchema,
    run: async (input, { now }) =>
      answerJobsSearch(input, { snapshot: await readJobsSnapshot(), now }, jev),
  });
  const get = defineCapability({
    name: "get_job",
    title: "Get a Buffalo job",
    about:
      "Load one active, source-backed opening by an ID returned from search_jobs.",
    by: "Buffalo Projects",
    effect: "reads",
    path: "/jobs",
    input: getJobMcpInputSchema,
    output: getJobMcpOutputSchema,
    run: async ({ id }, { now }) =>
      answerJob(id, { snapshot: await readJobsSnapshot(), now }),
  });
  const sources = defineCapability({
    name: "list_job_sources",
    title: "List Buffalo Jobs sources",
    about:
      'List job sources with their health, last successful check and published posting count, a page at a time (50 by default; follow pagination.nextCursor). Pass detail: "full" to add each source\'s quality: the share of its postings that state pay, work mode, employment type, and a posted date, and its latest accuracy audit (or not-yet-audited).',
    by: "Buffalo Projects",
    effect: "reads",
    path: "/jobs",
    input: listJobSourcesMcpInputSchema,
    output: listJobSourcesMcpOutputSchema,
    run: async (input) =>
      answerJobSources(input, { snapshot: await readJobsSnapshot() }),
  });
  /**
   * Same validation, budget and store as POST /api/jobs/reports. A report is a
   * note for maintainers; it never changes the listing by itself.
   */
  const report = defineCapability({
    name: "report_job_issue",
    title: "Report a wrong Buffalo job listing",
    about:
      "Tell Buffalo Projects that a listing from search_jobs or get_job looks wrong: closed, wrong pay, location, or date, or not a real job. Stores one report for maintainers to review; it does not change the listing. Limited to 20 reports an hour per network address.",
    by: "Buffalo Projects",
    effect: "keeps",
    input: reportJobIssueMcpInputSchema,
    output: reportJobIssueMcpOutputSchema,
    async run(input, { from }) {
      if (!from) {
        throw new CannotCall(
          "refused",
          "A report has to come from an address we can count.",
        );
      }
      const reports = reporting();
      const limited = await reports.limit(from);
      if (limited) {
        throw limited.status === 429
          ? new CannotCall(
              "too-many",
              "Too many reports from this address. Try again in an hour.",
            )
          : new CannotCall(
              "unavailable",
              "Reports are temporarily unavailable. Try again later.",
            );
      }
      const parsed = JobReportInputSchema.safeParse(input);
      if (!parsed.success) {
        throw new CannotCall("input", JOB_REPORT_INVALID_MESSAGE);
      }
      const outcome = await submitJobReport(
        parsed.data,
        { identifier: from, channel },
        reports,
      );
      if (outcome.kind === "not-found") {
        throw new CannotCall(
          "missing",
          "No published job matched that id. Use an id from search_jobs or get_job.",
        );
      }
      if (outcome.kind === "unavailable") {
        throw new CannotCall("unavailable", outcome.error);
      }
      return {
        status: "received" as const,
        jobId: outcome.jobId,
        reason: input.reason,
        next: "Buffalo Projects maintainers review reports and correct the listing or its source when the posting confirms the problem. The listing stays as it is until then.",
      };
    },
  });
  return { search, get, sources, report };
}

/** What there is to ask about jobs, on what is published now. */
export const jobs = jobsCapabilities();

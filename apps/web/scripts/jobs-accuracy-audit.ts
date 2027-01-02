#!/usr/bin/env tsx
/**
 * Checks a stratified sample of published jobs against their live sources
 * and, when asked, freezes the week's accuracy report. Read-only by default.
 *
 *   pnpm jobs:audit                  sample this ISO week, print the report
 *   pnpm jobs:audit --write          also write the week's report
 *   pnpm jobs:audit --week=2026-W43  a named week (the seed)
 *   pnpm jobs:audit --weekly         write this ISO week's report unless it
 *                                    exists: what the daily refresh runs
 *   pnpm jobs:audit --write --replace  overwrite an existing week's report
 *   pnpm jobs:audit --rendered       also read each job's live page on
 *                                    buffaloprojects.com (--site=URL to
 *                                    point elsewhere) and print where it
 *                                    differs from the source
 *   pnpm jobs:audit --source=<id>[,<id>] [--count=10]
 *                                    spot-check up to --count jobs from
 *                                    each named source (read-only; not
 *                                    the weekly sample, never written)
 *
 * `--dry-run` is accepted and changes nothing: it is the default.
 *
 * With --write, writes src/data/reports/jobs-accuracy-<week>.json and rebuilds
 * src/data/reports/jobs-accuracy-history.json, which the About page
 * reads. Prints a Markdown summary and, for each source over the alert
 * rate, a GitHub issue body to paste. Runbook: docs/operations.md#audits.
 *
 * JOBS_ACCURACY_AUDIT=off is the kill switch: the script exits without
 * fetching anything.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { atomicJsonWrite } from "./atomic-write";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { classifyJob, shownJob } from "../src/jobs/accuracy/classify";
import {
  renderedPageMismatches,
  type RenderedMismatch,
} from "../src/jobs/accuracy/renderedPage";
import {
  isoWeek,
  SAMPLE_RULE,
  sourceSample,
  stratifiedSample,
} from "../src/jobs/accuracy/sample";
import type { JobAuditResult } from "../src/jobs/accuracy/schema";
import { readSource } from "../src/jobs/accuracy/sourceRead";
import { fetchTextWithStatus } from "@/lib/http/collectionTransport";
import { HostThrottle, hostLimit } from "@/lib/http/hostThrottle";
import { JobDescriptionsSchema } from "../src/jobs/descriptionsSchema";
import { isEmployerOptedOut } from "../src/jobs/employerOptOuts";
import { jobPath } from "../src/jobs/publicPresentation";
import { PublishedJobsSnapshotSchema } from "../src/jobs/schema";
import {
  accuracyHistory,
  accuracySummaryMarkdown,
  buildAccuracyReport,
  JobsAccuracyReportSchema,
  sourceIssueBodies,
  type JobsAccuracyReport,
} from "../src/reports/jobsAccuracy";
import { mapLimited } from "../src/services/jev";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(appRoot, "src", "data");
const reportsDir = join(dataDir, "reports");
const historyPath = join(reportsDir, "jobs-accuracy-history.json");
const REPORT_FILE = /^jobs-accuracy-(\d{4}-W\d{2})\.json$/u;

/** Identifies the audit to the employers whose pages it reads. */
const USER_AGENT =
  "BuffaloProjectsAccuracyAudit/1.0 (+https://buffaloprojects.com/about)";
/** One request at a time per host, at least this far apart. */
const HOST_GAP_MS = 1_500;
/** Jobs read at once; the throttle still holds each host to one request. */
const JOBS_AT_ONCE = 12;
const TIMEOUT_MS = 15_000;

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return (
    process.argv
      .find((entry) => entry.startsWith(prefix))
      ?.slice(prefix.length) ?? null
  );
}

function reportPath(week: string): string {
  return join(reportsDir, `jobs-accuracy-${week}.json`);
}

function committedReports(): JobsAccuracyReport[] {
  return readdirSync(reportsDir)
    .filter((name) => REPORT_FILE.test(name))
    .map((name) =>
      JobsAccuracyReportSchema.parse(
        JSON.parse(readFileSync(join(reportsDir, name), "utf8")),
      ),
    );
}

async function main(): Promise<void> {
  if (process.env["JOBS_ACCURACY_AUDIT"] === "off") {
    console.log("JOBS_ACCURACY_AUDIT=off: the accuracy audit is switched off.");
    return;
  }
  const now = new Date();
  const checkedOn = now.toISOString().slice(0, 10);
  const week = option("week") ?? isoWeek(now);
  if (!/^\d{4}-W\d{2}$/u.test(week)) {
    throw new Error(`--week must be YYYY-Www, got ${week}`);
  }
  const weekly = flag("weekly");
  if (weekly && existsSync(reportPath(week))) {
    console.log(`Jobs accuracy ${week}: already published.`);
    return;
  }
  const write = weekly || flag("write");
  if (write && flag("dry-run")) {
    throw new Error("--write and --dry-run contradict each other.");
  }
  if (write && existsSync(reportPath(week)) && !flag("replace")) {
    throw new Error(
      `${reportPath(week)} exists. Pass --replace to overwrite it, or drop --write to look without writing.`,
    );
  }
  const sources = option("source")
    ?.split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (sources && write) {
    throw new Error(
      "--source is a spot check, not the weekly sample; it cannot --write.",
    );
  }
  const count = Number(option("count") ?? 10);
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`--count must be a positive whole number`);
  }
  const rendered = flag("rendered");
  const site = (option("site") ?? "https://buffaloprojects.com").replace(
    /\/+$/u,
    "",
  );

  const snapshot = PublishedJobsSnapshotSchema.parse(
    JSON.parse(
      readFileSync(join(appRoot, bundledSnapshotFile("jobs")), "utf8"),
    ),
  );
  const descriptionIds = new Set(
    JobDescriptionsSchema.parse(
      JSON.parse(
        readFileSync(
          join(appRoot, bundledSnapshotFile("descriptions")),
          "utf8",
        ),
      ),
    ).descriptions.map((description) => description.id),
  );
  const population = snapshot.jobs.filter((job) => !isEmployerOptedOut(job));
  const sample = sources
    ? sourceSample(population, sources, count, week)
    : stratifiedSample(population, week);
  if (sources && sample.length === 0) {
    throw new Error(`No published jobs from ${sources.join(", ")}.`);
  }
  console.log(
    `Sampled ${sample.length} of ${population.length} jobs for ${week}${sources ? ` from ${sources.join(", ")}` : ""}; one request at a time to each site.`,
  );

  // A site that asks for longer between requests gets it.
  const throttle = new HostThrottle((group) => ({
    concurrency: 1,
    minIntervalMs: Math.max(HOST_GAP_MS, hostLimit(group).minIntervalMs),
  }));
  const renderedMismatches: {
    job: string;
    page: string;
    mismatches: RenderedMismatch[];
  }[] = [];
  let read = 0;
  const results = await mapLimited(sample, JOBS_AT_ONCE, async (job) => {
    const shown = shownJob(job, descriptionIds);
    const observation = await readSource(job, {
      userAgent: USER_AGENT,
      timeoutMs: TIMEOUT_MS,
      retries: 1,
      throttle,
    });
    const result: JobAuditResult = classifyJob(shown, observation, checkedOn);
    if (rendered && observation.kind === "posting") {
      const page = `${site}${jobPath(job)}`;
      try {
        const html = await fetchTextWithStatus(page, {
          userAgent: USER_AGENT,
          timeoutMs: TIMEOUT_MS,
          retries: 1,
          throttle,
          allowedHosts: [new URL(page).hostname],
          allowedHostRelation: "exact",
          headers: { Accept: "text/html" },
        });
        // A source restamped with today's date says nothing about posting.
        const { postedOn, employmentType } = observation.posting;
        const mismatches = renderedPageMismatches(html.text, {
          postedOn: postedOn === checkedOn ? null : postedOn,
          employmentType,
        });
        if (mismatches.length > 0) {
          renderedMismatches.push({
            job: `${job.employer ?? "?"}: ${job.title ?? "?"}`,
            page,
            mismatches,
          });
        }
      } catch (error) {
        console.warn(
          `Rendered page ${page} unreadable: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    const note =
      result.verdict === "error"
        ? result.errors.map((error) => error.type).join(", ")
        : result.verdict === "unverifiable"
          ? result.reason
          : "";
    read += 1;
    console.log(
      `[${read}/${sample.length}] ${result.verdict.padEnd(12)} ${job.employer ?? "?"}: ${job.title ?? "?"}${note ? ` (${note})` : ""}`,
    );
    return result;
  });

  // Stop rule: when nothing could be reached, the network is the problem,
  // not the sources; a week of "unreachable" would be noise in the history.
  if (
    results.length > 0 &&
    results.every(
      (result) =>
        result.verdict === "unverifiable" && result.reason === "unreachable",
    )
  ) {
    console.error(
      "No source was reachable. Nothing written; check the network and rerun.",
    );
    process.exitCode = 1;
    return;
  }

  const earlier = committedReports()
    .filter((report) => report.week < week && report.status === "published")
    .sort((left, right) => right.week.localeCompare(left.week));
  const report = buildAccuracyReport({
    week,
    checkedOn,
    method: "automated",
    methodNote:
      "pnpm jobs:audit read each sampled job's apply link (and the Workday, Greenhouse or Infor Landmark API behind it) and compared the fields the source states with the published listing.",
    snapshotGeneratedAt: snapshot.generatedAt,
    seed: week,
    rule: SAMPLE_RULE,
    population: population.length,
    results,
    previous: earlier[0] ?? null,
  });

  console.log(`\n${accuracySummaryMarkdown(report)}`);
  if (rendered) {
    console.log(
      `\n## Live pages (not counted above)\n\n${renderedMismatches.length} of ${sample.length} sampled job pages differ from their source.`,
    );
    for (const entry of renderedMismatches) {
      for (const mismatch of entry.mismatches) {
        console.log(
          `- ${entry.job} (${entry.page}): ${mismatch.field} shows "${mismatch.rendered}", source "${mismatch.expected}"`,
        );
      }
    }
  }
  for (const issue of sourceIssueBodies(report)) {
    console.log(
      `\n---- GitHub issue (paste; not filed) ----\nTitle: ${issue.title}\n\n${issue.body}`,
    );
  }
  if (!write) {
    console.log(
      "\nRead-only: nothing written. Pass --write to save the report.",
    );
    return;
  }
  atomicJsonWrite(reportPath(week), report);
  atomicJsonWrite(historyPath, accuracyHistory(committedReports()));
  console.log(`\nWrote ${reportPath(week)} and ${historyPath}`);
}

await main();

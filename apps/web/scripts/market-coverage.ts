#!/usr/bin/env tsx
/**
 * Prints how much of the WNY job market the index reaches and how much of
 * what is open is the same role coming back:
 *
 *   pnpm jobs:coverage
 *
 * Reads the committed job history (corrected, so board ID re-issues are
 * merged), src/data/labor-benchmarks.json (`pnpm jobs:benchmarks`) and
 * src/data/employer-filings.json (`pnpm jobs:employers`).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import {
  correctJobHistory,
  JobHistorySchema,
} from "../src/jobs/history/jobHistory";
import {
  LONG_RUNNING_DAYS,
  MIN_ABSENCE_DAYS,
  REPOST_LOOKBACK_DAYS,
  repostReport,
  type RepostSummary,
} from "../src/jobs/history/reposts";
import type { Sector } from "../src/jobs/schema";
import { readEmployerNames } from "../src/jobs/sourceRegistry";
import { EmployerFilingsSchema } from "../src/organizations/employerFilings";
import { PUBLISHED_JOBS_SNAPSHOT } from "../src/jobs/publishedSnapshot";
import { employerCoverage } from "../src/reports/employerCoverage";
import {
  LaborBenchmarksSchema,
  marketCoverage,
  type CoverageRow,
} from "../src/reports/marketCoverage";
import { publishedRegionalCoverage } from "../src/reports/regionalCoverageLive";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = (name: string): string =>
  readFileSync(join(appRoot, "src", "data", name), "utf8");

const raw = JobHistorySchema.parse(
  JSON.parse(
    readFileSync(join(appRoot, bundledSnapshotFile("jobHistory")), "utf8"),
  ),
);
const history = correctJobHistory(raw, raw);
const benchmarks = LaborBenchmarksSchema.parse(
  JSON.parse(dataFile("labor-benchmarks.json")),
);

const open = Object.values(history.jobs).filter(
  (record) => record.regional && record.intervals.at(-1)!.removedAt === null,
);
const bySector: Partial<Record<Sector, number>> = {};
for (const record of open) {
  const sector = record.sector as Sector;
  bySector[sector] = (bySector[sector] ?? 0) + 1;
}

const percent = (value: number | null, digits = 1) =>
  value === null ? "n/a" : `${(value * 100).toFixed(digits)}%`;
const number = (value: number) => value.toLocaleString("en-US");

const coverage = marketCoverage(benchmarks, bySector);
const coverageLine = (row: CoverageRow) =>
  `| ${row.label}${row.proxyRate ? " *" : ""} | ${number(row.postings)} | ${number(row.jobs)} | ${number(row.expectedOpenings)} | ${percent(row.coverage)} |`;
console.log(
  [
    `## Market coverage, open WNY postings as of ${history.updatedAt.slice(0, 10)}`,
    "",
    `Jobs: QCEW ${coverage.employmentPeriod}, eight WNY counties. Openings rate: JOLTS ${coverage.openingsPeriod}, national.`,
    "",
    "| Group | Open postings | Jobs | Expected openings | Postings per opening |",
    "| --- | ---: | ---: | ---: | ---: |",
    coverageLine(coverage.total),
    ...[...coverage.groups]
      .sort((left, right) => right.expectedOpenings - left.expectedOpenings)
      .map(coverageLine),
    "",
    "\\* borrows a broader industry's openings rate.",
    "",
  ].join("\n"),
);

const repost = repostReport(history);
const shareLine = (label: string, summary: RepostSummary) =>
  `| ${label} | ${number(summary.open)} | ${percent(summary.new / summary.open, 0)} | ${percent(summary.relisted / summary.open, 0)} | ${percent(summary.reposted / summary.open, 0)} | ${percent(summary.longRunning / summary.open, 0)} | ${percent(summary.ageFloor / summary.open, 0)} |`;
console.log(
  [
    `## Reposts, history ${repost.historyStart.slice(0, 10)} to ${repost.asOf.slice(0, 10)}`,
    "",
    `Relisted: same ID back after ${MIN_ABSENCE_DAYS}+ days away. Reposted: new ID for a title the source closed in the last ${REPOST_LOOKBACK_DAYS} days. Long-running: up ${LONG_RUNNING_DAYS}+ days. Age floor: already up when the source was first read.`,
    "",
    "| Group | Open | New | Relisted | Reposted | Long-running | Age floor |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    shareLine("All", repost.total),
    ...repost.bySector.map((row) => shareLine(row.sector, row)),
    "",
    `Collector misses joined (same ID back within ${MIN_ABSENCE_DAYS} days): ${repost.total.joinedMisses}.`,
  ].join("\n"),
);

const employers = employerCoverage(
  EmployerFilingsSchema.parse(JSON.parse(dataFile("employer-filings.json"))),
  readEmployerNames(),
);
const UNREAD_SHOWN = 40;
console.log(
  [
    "",
    `## Employer coverage, Form 5500 filings for plan year ${employers.planYear}`,
    "",
    "Employers whose benefit plan is filed from a WNY town. Read: a registered Job Source names the employer. Participant counts are plan-wide, not local headcount.",
    "",
    "| Active participants | Employers | Read | Share |",
    "| --- | ---: | ---: | ---: |",
    ...[employers.total, ...employers.bands].map(
      (band) =>
        `| ${band.label} | ${number(band.employers)} | ${number(band.read)} | ${percent(band.employers ? band.read / band.employers : null, 0)} |`,
    ),
    "",
    `Largest unread (${UNREAD_SHOWN} of ${number(employers.unread.length)}):`,
    "",
    ...employers.unread
      .slice(0, UNREAD_SHOWN)
      .map(
        (filing) =>
          `- ${filing.name}, ${filing.city} (${number(filing.activeParticipants)})`,
      ),
  ].join("\n"),
);

// What /api/jobs and /data/jobs publish, read against the snapshot on disk as
// of its own date (in git this is not the live data).
const regional = publishedRegionalCoverage(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt),
  PUBLISHED_JOBS_SNAPSHOT,
);
console.log(
  [
    "",
    `## Published regional coverage, snapshot ${regional.asOf.slice(0, 10)}`,
    "",
    regional.summary,
  ].join("\n"),
);

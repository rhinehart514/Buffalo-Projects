#!/usr/bin/env tsx
/**
 * Freezes a monthly jobs report from one committed jobs snapshot.
 *
 *   pnpm jobs:report --edition=2026-08 --commit=<sha> --published=2026-08-14
 *
 * Writes src/data/reports/jobs-<edition>.json (the page's figures) and
 * public/reports/buffalo-jobs-<month>-<year>.csv (the rows behind them).
 * Rerunning with the same commit reproduces the same edition, with the
 * corrections every edition carries: opted-out employers are left out, and
 * pay that may have been a Consider estimate is kept only when the working-tree
 * job history read the same range after the fix (`correctEditionSnapshot`).
 * Sources paused on or before the published day are left out and listed in
 * the edition (`withoutPausedSources`).
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicJsonWrite, atomicWrite } from "./atomic-write";

import { JobHistorySchema } from "../src/changes/jobHistory";
import {
  buildJobsEdition,
  correctEditionSnapshot,
  EditionSnapshotSchema,
  jobsEditionCsv,
  withoutPausedSources,
} from "../src/reports/jobsEdition";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_PATH = "apps/web/src/data/jobs-snapshot.json";

function argument(name: string): string {
  const prefix = `--${name}=`;
  const value = process.argv
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length);
  if (!value) {
    throw new Error(`Missing --${name}=`);
  }
  return value;
}

const edition = argument("edition");
const commit = argument("commit");
const publishedOn = argument("published");
if (!/^\d{4}-\d{2}$/.test(edition)) {
  throw new Error(`--edition must be YYYY-MM, got ${edition}`);
}

const month = new Date(`${edition}-01T12:00:00Z`);
const monthName = month.toLocaleString("en-US", {
  month: "long",
  timeZone: "UTC",
});
const year = edition.slice(0, 4);
const slug = `buffalo-jobs-${monthName.toLowerCase()}-${year}`;

const sourceCommit = execFileSync("git", ["rev-parse", commit], {
  cwd: appRoot,
  encoding: "utf8",
}).trim();
const verified = JobHistorySchema.parse(
  JSON.parse(
    readFileSync(join(appRoot, "src", "data", "job-history.json"), "utf8"),
  ),
);
const corrected = correctEditionSnapshot(
  EditionSnapshotSchema.parse(
    JSON.parse(
      execFileSync("git", ["show", `${sourceCommit}:${SNAPSHOT_PATH}`], {
        cwd: appRoot,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
      }),
    ),
  ),
  verified,
);
const { snapshot, excludedSources } = withoutPausedSources(
  corrected,
  publishedOn,
);

const report = buildJobsEdition(snapshot, {
  edition,
  slug,
  monthLabel: `${monthName} ${year}`,
  publishedOn,
  rebuiltOn: new Date().toISOString().slice(0, 10),
  sourceCommit,
  excludedSources,
});

atomicJsonWrite(
  join(appRoot, "src", "data", "reports", `jobs-${edition}.json`),
  report,
);
atomicWrite(
  join(appRoot, "public", "reports", `${slug}.csv`),
  jobsEditionCsv(snapshot),
);

console.log(
  `${slug}: ${report.openings} openings, ${report.employerCount} employers, ${report.sourceCount} sources from ${sourceCommit.slice(0, 9)}`,
);

#!/usr/bin/env tsx
/**
 * Freezes a monthly jobs report from one committed jobs snapshot, by hand.
 * The daily refresh freezes each new month on its own
 * (scripts/monthly-jobs-edition.ts); use this to rebuild a past edition.
 *
 *   pnpm jobs:report --edition=2026-08 --commit=<sha> --published=2026-08-14
 *
 * Writes src/data/reports/jobs-<edition>.json (the page's figures),
 * public/reports/buffalo-jobs-<month>-<year>.csv (the rows behind them) and
 * the generated edition registries. Rerunning with the same commit reproduces
 * the same edition, with the corrections every edition carries: opted-out
 * employers are left out, and pay that may have been a Consider estimate is
 * kept only when the working-tree job history read the same range after the
 * fix (`correctEditionSnapshot`). Sources paused on or before the published
 * day are left out and listed in the edition (`withoutPausedSources`).
 */
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { freezeJobsEdition } from "./jobs-edition-freeze";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { isJobsEditionMonth } from "../src/reports/jobsEditionPaths";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_PATH = `apps/web/${bundledSnapshotFile("jobs")}`;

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
if (!isJobsEditionMonth(edition)) {
  throw new Error(`--edition must be YYYY-MM, got ${edition}`);
}

const sourceCommit = execFileSync("git", ["rev-parse", commit], {
  cwd: appRoot,
  encoding: "utf8",
}).trim();
const report = await freezeJobsEdition({
  appRoot,
  edition,
  snapshotJson: execFileSync(
    "git",
    ["show", `${sourceCommit}:${SNAPSHOT_PATH}`],
    { cwd: appRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
  ),
  sourceCommit,
  publishedOn,
});

console.log(
  `${report.slug}: ${report.openings} openings, ${report.employerCount} employers, ${report.sourceCount} sources from ${sourceCommit.slice(0, 9)}`,
);

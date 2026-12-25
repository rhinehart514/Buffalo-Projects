#!/usr/bin/env tsx
import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { todayIso as buffaloDay } from "../src/time/buffaloDate";
/**
 * The daily refresh's monthly jobs edition. On any day, if last month's
 * edition doesn't exist yet, freezes it from src/data/jobs-snapshot.json as
 * the refresh found it: the last published snapshot, before this run's
 * collection replaces it (see jobsEditionSchedule.ts for the date window).
 * Idempotent: a published month is never rebuilt here.
 *
 *   pnpm jobs:edition:monthly [--today=YYYY-MM-DD] [--source=<label>]
 *
 * --source names where the snapshot came from (the store version or the
 * commit); it defaults to the checkout's HEAD. Prints what it did; exits 0
 * when nothing is due.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  freezeJobsEdition,
  publishedJobsEditions,
} from "./jobs-edition-freeze";

import { EditionSnapshotSchema } from "../src/reports/jobsEdition";
import { monthlyEditionDecision } from "../src/reports/jobsEditionSchedule";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function option(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length);
}

const today = option("today") ?? buffaloDay(new Date());
const snapshotJson = readFileSync(
  join(appRoot, bundledSnapshotFile("jobs")),
  "utf8",
);
const { generatedAt } = EditionSnapshotSchema.pick({ generatedAt: true }).parse(
  JSON.parse(snapshotJson),
);
const decision = monthlyEditionDecision({
  today,
  published: publishedJobsEditions(appRoot).map(({ edition }) => edition),
  snapshotGeneratedAt: generatedAt,
});
if (!decision.build) {
  console.log(`Jobs edition ${decision.edition}: ${decision.reason}.`);
} else {
  const sourceCommit =
    option("source") ??
    `${execFileSync("git", ["rev-parse", "HEAD"], { cwd: appRoot, encoding: "utf8" }).trim()} (snapshot ${generatedAt})`;
  const report = await freezeJobsEdition({
    appRoot,
    edition: decision.edition,
    snapshotJson,
    sourceCommit,
    publishedOn: today,
  });
  console.log(
    `Froze ${report.slug}: ${report.openings} openings, ${report.employerCount} employers, ${report.sourceCount} sources, snapshot ${generatedAt}.`,
  );
}

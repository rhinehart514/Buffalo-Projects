/**
 * Shared by scripts/freeze-jobs-report.ts (by hand, from a commit) and
 * scripts/monthly-jobs-edition.ts (the daily refresh, from the snapshot it
 * starts from). Writes the edition JSON, its CSV, and both generated edition
 * registries.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { format, resolveConfig } from "prettier";
import { atomicJsonWrite, atomicWrite } from "./atomic-write";

import { JobHistorySchema } from "../src/changes/jobHistory";
import {
  buildJobsEdition,
  correctEditionSnapshot,
  EditionSnapshotSchema,
  jobsEditionCsv,
  JobsEditionSchema,
  type JobsEdition,
  withoutPausedSources,
} from "../src/reports/jobsEdition";
import {
  renderJobsEditionFiles,
  renderJobsEditionIndex,
} from "../src/reports/jobsEditionRegistry";
import {
  jobsEditionMonthLabel,
  jobsEditionSlug,
} from "../src/reports/jobsEditionPaths";

export function reportsDir(appRoot: string): string {
  return join(appRoot, "src", "data", "reports");
}

export function publishedJobsEditions(appRoot: string): JobsEdition[] {
  return readdirSync(reportsDir(appRoot))
    .filter((name) => /^jobs-\d{4}-\d{2}\.json$/u.test(name))
    .map((name) =>
      JobsEditionSchema.parse(
        JSON.parse(readFileSync(join(reportsDir(appRoot), name), "utf8")),
      ),
    );
}

async function writeFormatted(path: string, source: string): Promise<void> {
  const options = (await resolveConfig(path)) ?? {};
  atomicWrite(path, await format(source, { ...options, filepath: path }));
}

/** Rewrites jobsEditionFiles.ts and jobsEditionIndex.ts from the JSON files. */
export async function writeJobsEditionRegistry(appRoot: string): Promise<void> {
  const editions = publishedJobsEditions(appRoot);
  await writeFormatted(
    join(reportsDir(appRoot), "jobsEditionFiles.ts"),
    renderJobsEditionFiles(editions),
  );
  await writeFormatted(
    join(reportsDir(appRoot), "jobsEditionIndex.ts"),
    renderJobsEditionIndex(editions),
  );
}

export async function freezeJobsEdition({
  appRoot,
  edition,
  snapshotJson,
  sourceCommit,
  publishedOn,
}: {
  appRoot: string;
  edition: string;
  /** The raw jobs snapshot the edition is frozen from. */
  snapshotJson: string;
  /** The commit (or store version) that snapshot came from. */
  sourceCommit: string;
  publishedOn: string;
}): Promise<JobsEdition> {
  const slug = jobsEditionSlug(edition);
  const verified = JobHistorySchema.parse(
    JSON.parse(
      readFileSync(join(appRoot, "src", "data", "job-history.json"), "utf8"),
    ),
  );
  const corrected = correctEditionSnapshot(
    EditionSnapshotSchema.parse(JSON.parse(snapshotJson)),
    verified,
  );
  const { snapshot, excludedSources } = withoutPausedSources(
    corrected,
    publishedOn,
  );
  const report = buildJobsEdition(snapshot, {
    edition,
    slug,
    monthLabel: jobsEditionMonthLabel(edition),
    publishedOn,
    rebuiltOn: new Date().toISOString().slice(0, 10),
    sourceCommit,
    excludedSources,
  });
  atomicJsonWrite(join(reportsDir(appRoot), `jobs-${edition}.json`), report);
  atomicWrite(
    join(appRoot, "public", "reports", `${slug}.csv`),
    jobsEditionCsv(snapshot),
  );
  await writeJobsEditionRegistry(appRoot);
  return report;
}

#!/usr/bin/env tsx
/**
 * Writes src/data/job-redirects.json, the table the edge middleware uses to
 * send closed job URLs to a page that still exists (see
 * src/jobs/retiredJobRedirects.ts).
 *
 *   pnpm jobs:redirects
 *
 * `pnpm build` runs it first, so a deployment's table always matches the
 * snapshot it serves. The data refresh runs it too and commits the result
 * with the snapshots, so the committed copy stays current.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { atomicJsonWrite } from "./atomic-write";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { JobHistorySchema } from "../src/jobs/history/jobHistory";
import { getKnownJobSlugs } from "../src/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "../src/jobs/publishedSnapshot";
import { buildRetiredJobRedirectTable } from "../src/jobs/retiredJobRedirects";
import { readPublishedJobs } from "../src/jobs/publicRead";
import { retiredJobRedirectInputs } from "../src/queries/retiredJobRedirectInputs";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(appRoot, bundledSnapshotFile("jobRedirects"));

const history = JobHistorySchema.parse(
  JSON.parse(
    readFileSync(join(appRoot, bundledSnapshotFile("jobHistory")), "utf8"),
  ),
);
// Read at the snapshot's own time, not the clock's: the table then depends
// only on the data, so a build of the same snapshot writes the same file.
// Read at today's date, a snapshot older than the posting deadline came out
// empty and a local build rewrote the committed table.
const at = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const table = buildRetiredJobRedirectTable(
  retiredJobRedirectInputs({
    history,
    jobs: readPublishedJobs(at, PUBLISHED_JOBS_SNAPSHOT).jobs,
    liveSlugs: getKnownJobSlugs(at, PUBLISHED_JOBS_SNAPSHOT),
    snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
  }),
);
atomicJsonWrite(output, table);
console.log(
  `Job redirects: ${table.live.length} live slugs, ${Object.keys(table.retired).length} past postings, ${table.targets.length} destinations.`,
);

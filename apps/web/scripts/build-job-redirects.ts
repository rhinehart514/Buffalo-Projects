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

import { JobHistorySchema } from "../src/changes/jobHistory";
import { getKnownJobSlugs } from "../src/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "../src/jobs/publishedSnapshot";
import { buildRetiredJobRedirectTable } from "../src/jobs/retiredJobRedirects";
import { getBuffaloNowProjection } from "../src/queries/buffaloNow";
import { retiredJobRedirectInputs } from "../src/queries/retiredJobRedirectInputs";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(appRoot, "src/data/job-redirects.json");

const history = JobHistorySchema.parse(
  JSON.parse(readFileSync(join(appRoot, "src/data/job-history.json"), "utf8")),
);
const table = buildRetiredJobRedirectTable(
  retiredJobRedirectInputs({
    history,
    projection: getBuffaloNowProjection(),
    liveSlugs: getKnownJobSlugs(),
    snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
  }),
);
atomicJsonWrite(output, table);
console.log(
  `Job redirects: ${table.live.length} live slugs, ${Object.keys(table.retired).length} past postings, ${table.targets.length} destinations.`,
);

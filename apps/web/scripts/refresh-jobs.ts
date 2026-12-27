#!/usr/bin/env tsx

import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import {
  FirstSeenLedgerSchema,
  type FirstSeenLedger,
} from "../src/changes/firstSeen";
import {
  JobDescriptionsSchema,
  type JobDescriptions,
} from "../src/jobs/descriptionsSchema";
import { describeCompletenessDrift } from "../src/jobs/completeness";
import { liveReads } from "../src/jobs/finder/live";
import { fileOutsidePostings } from "../src/jobs/outsidePostings";
import { refreshJobs, type JobsRefreshOptions } from "../src/jobs/refreshJobs";
import {
  PublishedJobsSnapshotSchema,
  type PublishedJobsSnapshot,
} from "../src/jobs/schema";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { jevRunner, rateLimited } from "../src/services/jev";
import { atomicJsonWrite } from "./atomic-write";
import { writeJobOrganizationCatalog } from "./job-organization-catalog";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const appRoot = join(scriptDir, "..");
const snapshotPath = join(appRoot, bundledSnapshotFile("jobs"));
const descriptionsPath = join(appRoot, bundledSnapshotFile("descriptions"));
const organizationSnapshotPath = join(
  appRoot,
  "src",
  "data",
  "job-organizations-snapshot.json",
);
const ledgerPath = join(appRoot, bundledSnapshotFile("firstSeen"));
const reportPath = join(appRoot, "artifacts", "jobs-refresh-report.json");
const extractionCache = fileExtractionCache(
  join(appRoot, ".cache", "extractions"),
);
/** Jev's account limit. */
const JEV_REQUESTS_PER_MINUTE = 1_200;
function parseArgs(argv: readonly string[]): JobsRefreshOptions {
  let sourceId: string | null = null;
  let baselineDir: string | null = null;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--source") {
      sourceId = argv[index + 1] ?? null;
      index += 1;
    } else if (argument?.startsWith("--source=")) {
      sourceId = argument.slice("--source=".length) || null;
    } else if (
      argument === "--baseline-dir" ||
      argument?.startsWith("--baseline-dir=")
    ) {
      const value =
        argument === "--baseline-dir"
          ? argv[++index]
          : argument.slice("--baseline-dir=".length);
      if (!value || value.startsWith("--"))
        throw new Error("--baseline-dir requires a directory");
      baselineDir = resolve(value);
    }
  }
  if (baselineDir && !argv.includes("--dry-run")) {
    throw new Error(
      "--baseline-dir requires --dry-run; publication must use the canonical baseline",
    );
  }
  return {
    sourceId,
    baselineDir,
    dryRun: argv.includes("--dry-run"),
    validateOnly: argv.includes("--validate-only"),
    acceptGrowth: argv.includes("--accept-growth"),
    acceptDrop: argv.includes("--accept-drop"),
  };
}

function readSnapshot(
  baselineDir: string | null,
): PublishedJobsSnapshot | null {
  const path = baselineDir
    ? join(baselineDir, basename(bundledSnapshotFile("jobs")))
    : snapshotPath;
  if (!existsSync(path)) {
    if (baselineDir) throw new Error(`Missing experimental baseline: ${path}`);
    return null;
  }
  return PublishedJobsSnapshotSchema.parse(
    JSON.parse(readFileSync(path, "utf8")),
  );
}

function readLedger(baselineDir: string | null): FirstSeenLedger | null {
  const path = baselineDir
    ? join(baselineDir, basename(bundledSnapshotFile("firstSeen")))
    : ledgerPath;
  if (!existsSync(path)) {
    if (baselineDir) throw new Error(`Missing experimental ledger: ${path}`);
    return null;
  }
  return FirstSeenLedgerSchema.parse(JSON.parse(readFileSync(path, "utf8")));
}

function readDescriptions(
  baselineDir: string | null,
): JobDescriptions["descriptions"] {
  const path = baselineDir
    ? join(baselineDir, basename(bundledSnapshotFile("descriptions")))
    : descriptionsPath;
  if (!existsSync(path)) {
    if (baselineDir)
      throw new Error(`Missing experimental descriptions: ${path}`);
    return [];
  }
  return JobDescriptionsSchema.parse(JSON.parse(readFileSync(path, "utf8")))
    .descriptions;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const now = new Date();
  const existing = readSnapshot(options.baselineDir);
  if (options.validateOnly && !existing)
    throw new Error(`No published snapshot at ${snapshotPath}`);
  const jev = options.validateOnly ? null : jevRunner();
  const artifacts = await refreshJobs({
    options,
    existing,
    now,
    ledger: options.validateOnly ? null : readLedger(options.baselineDir),
    previousDescriptions: options.validateOnly
      ? []
      : readDescriptions(options.baselineDir),
    run: jev ? rateLimited(jev, JEV_REQUESTS_PER_MINUTE) : null,
    extractionCache,
    // A held drop is checked posting by posting before a person is asked.
    readPosting: liveReads().readPosting,
    outsidePostings: fileOutsidePostings(
      join(appRoot, ".cache", "outside-postings.json"),
      join(appRoot, "src"),
      now,
    ),
  });
  const { report, snapshot, descriptions, ledger } = artifacts;
  for (const look of report.secondLooks ?? [])
    console.warn(`SECOND LOOK ${look.sourceId}: ${look.reason}`);
  for (const flag of report.sourceDropFlags) console.warn(`REVIEW: ${flag}`);
  for (const entry of report.completenessDrift)
    console.warn(`REVIEW completeness: ${describeCompletenessDrift(entry)}`);
  atomicJsonWrite(reportPath, report);
  if (report.validationErrors.length > 0)
    throw new Error(report.validationErrors.join("; "));
  if (report.published && snapshot && descriptions) {
    atomicJsonWrite(snapshotPath, snapshot);
    atomicJsonWrite(descriptionsPath, descriptions);
    writeJobOrganizationCatalog(
      organizationSnapshotPath,
      snapshot.jobs,
      snapshot.generatedAt,
    );
    // data:changes rebuilds a missing ledger from history; strikes wait until it exists.
    if (ledger) atomicJsonWrite(ledgerPath, ledger);
  }
  console.log(JSON.stringify(report, null, 2));
}

await main();

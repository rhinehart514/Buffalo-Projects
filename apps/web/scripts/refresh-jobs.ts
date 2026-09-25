#!/usr/bin/env tsx

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { FORTY_THREE_NORTH_JOBS } from "../src/data/43north-jobs";
import { BUFFALO_JOBS } from "../src/data/buffalo-jobs";
import {
  AUTOMATED_COLLECTOR_CONFIGS,
  type RuntimeCollectorConfig,
} from "../src/jobs/collectorConfigs";
import {
  collectConsiderJobsResult,
  considerScanCompleteness,
} from "../src/jobs/collectors";
import { collectConfiguredSource } from "../src/jobs/acquisition";
import { isPostingActiveAtRead } from "../src/jobs/activeEvidence";
import { isWnyLocationText, mayBeWnyListing } from "../src/jobs/geography";
import { normalizeJobPosting } from "../src/jobs/normalize";
import type {
  JobSourceRun,
  PublishedJob,
  PublishedJobsSnapshot,
} from "../src/jobs/publishedSnapshot";
import {
  applyCollectedPartition,
  assembleSourceRuns,
  buildCoverage,
  dedupePublishedJobs,
  pruneExpiredUnattemptedJobs,
  validatePublishedSnapshot,
  type CollectedSourcePartition,
} from "../src/jobs/refresh";
import type {
  NormalizedJobPosting,
  RawJobPosting,
  RawJobSource,
} from "../src/jobs/types";
import {
  buildJobOrganizationCatalog,
  type JobOrganizationCatalog,
} from "../src/organizations/jobOrganizations";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const appRoot = join(scriptDir, "..");
const snapshotPath = join(appRoot, "src", "data", "jobs-snapshot.json");
const organizationSnapshotPath = join(
  appRoot,
  "src",
  "data",
  "job-organizations-snapshot.json",
);
const reportPath = join(appRoot, "artifacts", "jobs-refresh-report.json");
const FORTY_THREE_NORTH_SOURCE_ID = "43north-jobs-43north-org-jobs";
const MAX_CONCURRENCY = 4;
const SOURCE_TIMEOUT_MS = 45_000;

const LOCAL_SOURCE_IDS = new Set([
  "buffalo-pumps-itt-recruiting-paylocity-com-recruiting-jobs-all-39024931-7f4c-4385-888c-69353e7de833-buffalo-pumps",
  "elderwood-www-elderwoodcareers-com-wny",
  // Every posting lists Buffalo (14221) or Williamsville, often only in
  // additionalLocations behind a "Hybrid Career"/"Remote Career" primary.
  "independent-health-www-independenthealth-com-about-careers",
  "lactalis-usa-buffalo-plant-www-lactalisusa-com",
  "planned-parenthood-of-central-and-western-new-york-recruiting-paylocity-com-recruiting-jobs-list-3291-planned-parenthood-of-central-and-western-new-york",
  "roswell-park-comprehensive-cancer-center-roswellpark-wd5-myworkdayjobs-com-externalcareers",
  "seneca-buffalo-creek-casino-seneca-gaming-corporation-thebest8hours-com-were-serving-up-opportunities",
  // PeopleAdmin Atom entries (Buffalo State, UB) carry no location; both
  // portals only post for their Buffalo/Amherst campuses.
  "suny-buffalo-state-university-jobs-buffalostate-edu-postings-search",
  "suny-erie-community-college-ecc-wd5-myworkdayjobs-com-careeropportunities",
  "university-at-buffalo-www-ubjobs-buffalo-edu-postings-search",
]);

interface CliOptions {
  sourceId: string | null;
  dryRun: boolean;
  validateOnly: boolean;
  bootstrapOnly: boolean;
  acceptGrowth: boolean;
}

interface RefreshReport {
  generatedAt: string;
  mode: "bootstrap" | "refresh" | "dry-run" | "validate";
  requestedSource: string | null;
  previousPostingCount: number;
  publishedPostingCount: number;
  added: number;
  removed: number;
  validationErrors: string[];
  published: boolean;
  sourceRuns: JobSourceRun[];
}

function parseArgs(argv: readonly string[]): CliOptions {
  let sourceId: string | null = null;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--source") {
      sourceId = argv[index + 1] ?? null;
      index += 1;
    } else if (argument?.startsWith("--source=")) {
      sourceId = argument.slice("--source=".length) || null;
    }
  }
  return {
    sourceId,
    dryRun: argv.includes("--dry-run"),
    validateOnly: argv.includes("--validate-only"),
    bootstrapOnly: argv.includes("--bootstrap-only"),
    acceptGrowth: argv.includes("--accept-growth"),
  };
}

function readSnapshot(): PublishedJobsSnapshot | null {
  if (!existsSync(snapshotPath)) {
    return null;
  }
  return JSON.parse(
    readFileSync(snapshotPath, "utf8"),
  ) as PublishedJobsSnapshot;
}

function atomicJsonWrite(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporaryPath = `${path}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  renameSync(temporaryPath, path);
}

function readOrganizationCatalog(): JobOrganizationCatalog | null {
  if (!existsSync(organizationSnapshotPath)) {
    return null;
  }
  return JSON.parse(
    readFileSync(organizationSnapshotPath, "utf8"),
  ) as JobOrganizationCatalog;
}

function writeOrganizationCatalog(
  jobs: readonly PublishedJob[],
  generatedAt: string,
): void {
  atomicJsonWrite(
    organizationSnapshotPath,
    buildJobOrganizationCatalog(readOrganizationCatalog(), jobs, generatedAt),
  );
}

function checkedAtOf(value: unknown, fallback: string): string {
  if (
    typeof value === "object" &&
    value !== null &&
    "checkedAt" in value &&
    typeof value.checkedAt === "string"
  ) {
    return value.checkedAt;
  }
  return fallback;
}

function bootstrapSnapshot(now: Date): PublishedJobsSnapshot {
  const generatedAt = now.toISOString();
  const startupJobs: PublishedJob[] = FORTY_THREE_NORTH_JOBS.map((job) => ({
    ...job,
    checkedAt: checkedAtOf(job, generatedAt),
    evidenceBasis: "source-reported",
  }));
  const reviewedJobs: PublishedJob[] = BUFFALO_JOBS.filter(
    (job) => job.activeAtSource === true,
  ).map((job) => {
    const normalized = normalizeJobPosting({
      ...job,
      source: job.source,
      sourceId: job.sourceId,
      externalId: job.externalId,
      sector: job.sector,
      sourceTier: job.sourceTier,
      freshness: "current",
    });
    return {
      ...normalized,
      checkedAt: job.checkedAt,
      evidenceBasis: "checked-at-source" as const,
    };
  });
  const jobs = dedupePublishedJobs([...startupJobs, ...reviewedJobs])
    .filter((job) => isPostingActiveAtRead(job, now))
    .map((job) => ({ ...job, description: null }));
  const sourceIds = [...new Set(jobs.map((job) => job.sourceId))].sort();
  const sourceRuns: JobSourceRun[] = sourceIds.map((sourceId) => {
    const sourceJobs = jobs.filter((job) => job.sourceId === sourceId);
    const first = sourceJobs[0];
    const lastSuccessfulAt =
      sourceJobs
        .map((job) => job.checkedAt)
        .sort()
        .at(-1) ?? generatedAt;
    return {
      sourceId,
      organization:
        first?.source.organization ?? first?.employer ?? "Unknown source",
      collector:
        sourceId === FORTY_THREE_NORTH_SOURCE_ID ? "consider" : "reviewed-seed",
      status: "healthy",
      attemptedAt: lastSuccessfulAt,
      lastSuccessfulAt,
      observed: sourceJobs.length,
      published: sourceJobs.length,
      previous: 0,
      reason: null,
    };
  });
  return {
    schemaVersion: 1,
    generatedAt,
    jobs,
    coverage: buildCoverage(jobs, sourceRuns),
    sourceRuns,
  };
}

function sourceIdFor(config: RuntimeCollectorConfig): string {
  return config.sourceId ?? config.canonicalSourceId;
}

function sourceFor(config: RuntimeCollectorConfig): RawJobSource {
  if (!config.source) {
    throw new Error(`Collector config has no source: ${sourceIdFor(config)}`);
  }
  return config.source;
}

function organizationFor(config: RuntimeCollectorConfig): string {
  return (
    config.organization ?? sourceFor(config).organization ?? sourceIdFor(config)
  );
}

function isWnyPosting(
  posting: NormalizedJobPosting,
  config: RuntimeCollectorConfig,
): boolean {
  if (LOCAL_SOURCE_IDS.has(sourceIdFor(config))) {
    return true;
  }
  return isWnyLocationText(
    [
      posting.location.original,
      posting.location.display,
      posting.location.city,
      posting.location.region,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function normalizedPublishedJobs(
  rawJobs: readonly RawJobPosting[],
  checkedAt: string,
  config: RuntimeCollectorConfig,
): PublishedJob[] {
  const now = new Date(checkedAt);
  const source = sourceFor(config);
  return rawJobs
    .map((raw) =>
      normalizeJobPosting({
        ...raw,
        source,
        sourceId: sourceIdFor(config),
        sector: source.sector,
        sourceTier: source.sourceTier,
        freshness: raw.freshness ?? "current",
      }),
    )
    .filter((job) => isPostingActiveAtRead(job, now))
    .filter((job) => isWnyPosting(job, config))
    .map((job) => ({
      ...job,
      checkedAt,
      evidenceBasis: "checked-at-source" as const,
    }));
}

/** Skip detail fetches for listings that are plainly outside WNY. */
function scopedConfig(config: RuntimeCollectorConfig): RuntimeCollectorConfig {
  if (
    config.adapter !== "workday-cxs" ||
    LOCAL_SOURCE_IDS.has(sourceIdFor(config))
  ) {
    return config;
  }
  return { ...config, listingInScope: mayBeWnyListing };
}

async function configuredPartition(
  config: RuntimeCollectorConfig,
  attemptedAt: string,
  acceptGrowth: boolean,
): Promise<CollectedSourcePartition> {
  const sourceId = sourceIdFor(config);
  const organization = organizationFor(config);
  try {
    const result = await collectConfiguredSource(scopedConfig(config));
    const jobs = normalizedPublishedJobs(result.jobs, attemptedAt, config);
    const failureSummary = [...result.failures, ...result.detailFailures]
      .slice(0, 3)
      .map((failure) => failure.message)
      .join("; ");
    const authoritativeStatus =
      config.adapter === "jsonld" ? "partial" : result.status;
    return {
      sourceId,
      organization,
      collector: config.adapter,
      attemptedAt,
      status: authoritativeStatus,
      jobs,
      observed: result.jobs.length,
      reason:
        config.adapter === "jsonld"
          ? "JSON-LD configuration proves a detail page, not a complete source inventory"
          : failureSummary || null,
      allowLargeIncrease: acceptGrowth,
    };
  } catch (error) {
    return {
      sourceId,
      organization,
      collector: config.adapter,
      attemptedAt,
      status: "failed",
      jobs: [],
      observed: 0,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

async function fortyThreeNorthPartition(
  attemptedAt: string,
): Promise<CollectedSourcePartition> {
  try {
    const source = {
      sourceId: FORTY_THREE_NORTH_SOURCE_ID,
      organization: "43North",
      sourceUrl: "https://jobs.43north.org/jobs",
      sourceTier: "local-board" as const,
      sector: "technology" as const,
      geography: "43North startup and portfolio-company openings",
      platform: "Consider/Mendel Boards",
      verifiedAt: attemptedAt.slice(0, 10),
    };
    const result = await collectConsiderJobsResult(
      {
        source,
        pageSize: 50,
        maxPages: 8,
        maxJobs: 400,
        verifyCanonicalDetails: false,
      },
      { timeoutMs: SOURCE_TIMEOUT_MS, maxResponseBytes: 8_000_000 },
    );
    const { complete, reason } = considerScanCompleteness(result);
    const jobs: PublishedJob[] = result.jobs.map((raw) => ({
      ...normalizeJobPosting({ ...raw, freshness: "current" }),
      checkedAt: attemptedAt,
      evidenceBasis: "source-reported",
    }));
    return {
      sourceId: FORTY_THREE_NORTH_SOURCE_ID,
      organization: "43North",
      collector: "consider",
      attemptedAt,
      status: complete ? "complete" : "partial",
      jobs,
      observed: result.jobs.length,
      reason,
    };
  } catch (error) {
    return {
      sourceId: FORTY_THREE_NORTH_SOURCE_ID,
      organization: "43North",
      collector: "consider",
      attemptedAt,
      status: "failed",
      jobs: [],
      observed: 0,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

async function mapConcurrent<T, R>(
  values: readonly T[],
  concurrency: number,
  mapper: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < values.length) {
      const index = cursor;
      cursor += 1;
      const value = values[index];
      if (value !== undefined) {
        results[index] = await mapper(value);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, worker),
  );
  return results;
}

function sourceSelection(options: CliOptions): RuntimeCollectorConfig[] {
  if (!options.sourceId || options.sourceId === "all") {
    return [...AUTOMATED_COLLECTOR_CONFIGS];
  }
  return AUTOMATED_COLLECTOR_CONFIGS.filter((config) =>
    [sourceIdFor(config), config.organization]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase() === options.sourceId?.toLowerCase()),
  );
}

function identities(jobs: readonly PublishedJob[]): Set<string> {
  return new Set(
    jobs.map(
      (job) =>
        job.id ??
        job.applicationUrl ??
        `${job.sourceId}:${job.externalId ?? job.title ?? "unknown"}`,
    ),
  );
}

function difference(left: Set<string>, right: Set<string>): number {
  return [...left].filter((value) => !right.has(value)).length;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const now = new Date();
  const existing = readSnapshot();
  const baseline = options.bootstrapOnly
    ? bootstrapSnapshot(now)
    : (existing ?? bootstrapSnapshot(now));

  if (options.validateOnly) {
    const validationErrors = validatePublishedSnapshot(baseline);
    const report: RefreshReport = {
      generatedAt: now.toISOString(),
      mode: "validate",
      requestedSource: options.sourceId,
      previousPostingCount: baseline.jobs.length,
      publishedPostingCount: baseline.jobs.length,
      added: 0,
      removed: 0,
      validationErrors,
      published: false,
      sourceRuns: baseline.sourceRuns,
    };
    atomicJsonWrite(reportPath, report);
    if (validationErrors.length > 0) {
      throw new Error(validationErrors.join("; "));
    }
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  if (options.bootstrapOnly || !existing) {
    const validationErrors = validatePublishedSnapshot(baseline);
    if (validationErrors.length > 0) {
      throw new Error(validationErrors.join("; "));
    }
    const report: RefreshReport = {
      generatedAt: now.toISOString(),
      mode: "bootstrap",
      requestedSource: options.sourceId,
      previousPostingCount: existing?.jobs.length ?? 0,
      publishedPostingCount: baseline.jobs.length,
      added: baseline.jobs.length,
      removed: 0,
      validationErrors,
      published: !options.dryRun,
      sourceRuns: baseline.sourceRuns,
    };
    if (!options.dryRun) {
      atomicJsonWrite(snapshotPath, baseline);
      writeOrganizationCatalog(baseline.jobs, baseline.generatedAt);
    }
    atomicJsonWrite(reportPath, report);
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const attemptedAt = now.toISOString();
  const includeFortyThreeNorth =
    !options.sourceId ||
    options.sourceId === "all" ||
    options.sourceId.toLowerCase() === "43north" ||
    options.sourceId === FORTY_THREE_NORTH_SOURCE_ID;
  const configs = sourceSelection(options);
  if (options.sourceId && !includeFortyThreeNorth && configs.length === 0) {
    throw new Error(`Unknown supported source: ${options.sourceId}`);
  }

  const configuredPartitions = await mapConcurrent(
    configs,
    MAX_CONCURRENCY,
    (config) => configuredPartition(config, attemptedAt, options.acceptGrowth),
  );
  const partitions = [
    ...(includeFortyThreeNorth
      ? [await fortyThreeNorthPartition(attemptedAt)]
      : []),
    ...configuredPartitions,
  ];

  let jobs = [...baseline.jobs];
  const attemptedRuns = new Map<string, JobSourceRun>();
  for (const partition of partitions) {
    const applied = applyCollectedPartition(jobs, partition, now);
    jobs = [
      ...jobs.filter((job) => job.sourceId !== partition.sourceId),
      ...applied.jobs,
    ];
    attemptedRuns.set(partition.sourceId, applied.run);
  }
  jobs = dedupePublishedJobs(
    pruneExpiredUnattemptedJobs(jobs, new Set(attemptedRuns.keys()), now),
  )
    .filter((job) => isPostingActiveAtRead(job, now))
    .map((job) => ({ ...job, description: null }));

  const sourceRuns = assembleSourceRuns(
    jobs,
    baseline.sourceRuns,
    attemptedRuns,
  );
  const candidate: PublishedJobsSnapshot = {
    schemaVersion: 1,
    generatedAt: attemptedAt,
    jobs,
    coverage: buildCoverage(jobs, sourceRuns),
    sourceRuns,
  };
  const validationErrors = validatePublishedSnapshot(candidate);
  if (
    baseline.jobs.length > 0 &&
    candidate.jobs.length < Math.floor(baseline.jobs.length * 0.7)
  ) {
    validationErrors.push("aggregate posting count fell by more than 30%");
  }

  const previousIds = identities(baseline.jobs);
  const candidateIds = identities(candidate.jobs);
  const report: RefreshReport = {
    generatedAt: attemptedAt,
    mode: options.dryRun ? "dry-run" : "refresh",
    requestedSource: options.sourceId,
    previousPostingCount: baseline.jobs.length,
    publishedPostingCount: candidate.jobs.length,
    added: difference(candidateIds, previousIds),
    removed: difference(previousIds, candidateIds),
    validationErrors,
    published: !options.dryRun && validationErrors.length === 0,
    sourceRuns,
  };
  atomicJsonWrite(reportPath, report);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }
  if (!options.dryRun) {
    atomicJsonWrite(snapshotPath, candidate);
    writeOrganizationCatalog(candidate.jobs, candidate.generatedAt);
  }
  console.log(JSON.stringify(report, null, 2));
}

await main();

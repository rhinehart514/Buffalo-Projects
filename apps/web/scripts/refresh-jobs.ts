#!/usr/bin/env tsx

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  AUTOMATED_COLLECTOR_CONFIGS,
  type RuntimeCollectorConfig,
} from "../src/jobs/collectorConfigs";
import {
  FirstSeenLedgerSchema,
  type FirstSeenLedger,
} from "../src/changes/firstSeen";
import { jobKey } from "../src/changes/jobs";
import {
  CollectorError,
  collectConsiderJobsResult,
  considerScanCompleteness,
  isGoneHttpError,
  linkedPosting,
} from "../src/jobs/collectors";
import { collectConfiguredSource } from "../src/jobs/acquisition";
import {
  hasUnparsedDeadline,
  isPostingActiveAtRead,
} from "../src/jobs/activeEvidence";
import {
  refreshJobClassifications,
  type JobClassificationReport,
} from "../src/jobs/classify";
import {
  dedupeCrossSourceJobs,
  type JobDedupeReport,
} from "../src/jobs/crossSourceDedupe";
import {
  completenessDrift,
  describeCompletenessDrift,
  type CompletenessDrift,
} from "../src/jobs/completeness";
import { publishedDescriptions } from "../src/jobs/descriptions";
import {
  refreshJobOccupations,
  type JobOccupationReport,
} from "../src/jobs/occupationCoding";
import {
  JOB_DESCRIPTIONS_SCHEMA_VERSION,
  JobDescriptionsSchema,
  type JobDescriptions,
} from "../src/jobs/descriptionsSchema";
import { isEmployerOptedOut } from "../src/jobs/employerOptOuts";
import { isFromPausedSource } from "../src/jobs/pausedSources";
import { publishedJob } from "../src/jobs/facts";
import { refreshJobFacts, type JobFactsReport } from "../src/jobs/factsRefresh";
import { isWnyLocationText, mayBeWnyListing } from "../src/jobs/geography";
import { isRemoteUsAtWnyCompany } from "../src/jobs/jobScope";
import {
  advanceLivenessStrikes,
  checkJobLiveness,
  type LivenessReport,
} from "../src/jobs/liveness";
import { normalizeJobPosting, stableJobId } from "../src/jobs/normalize";
import {
  aggregateDropError,
  applyCollectedPartition,
  assembleSourceRuns,
  buildCoverage,
  dedupePublishedJobs,
  FORTY_THREE_NORTH_SOURCE_ID,
  noteRemovals,
  SUSPICIOUS_DROP_REASON,
  pruneExpiredUnattemptedJobs,
  summarizeRemovals,
  validatePublishedSnapshot,
  type CollectedSourcePartition,
  type JobRemovalReasons,
  type JobRemovalReport,
} from "../src/jobs/refresh";
import {
  JOBS_SNAPSHOT_SCHEMA_VERSION,
  PublishedJobsSnapshotSchema,
  type JobSourceRun,
  type NormalizedJobPosting,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "../src/jobs/schema";
import type { RawJobPosting, RawJobSource } from "../src/jobs/types";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { jevRunner, rateLimited } from "../src/services/jev";

import { atomicJsonWrite } from "./atomic-write";
import { writeJobOrganizationCatalog } from "./job-organization-catalog";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const appRoot = join(scriptDir, "..");
const snapshotPath = join(appRoot, "src", "data", "jobs-snapshot.json");
const descriptionsPath = join(appRoot, "src", "data", "job-descriptions.json");
const organizationSnapshotPath = join(
  appRoot,
  "src",
  "data",
  "job-organizations-snapshot.json",
);
const ledgerPath = join(appRoot, "src", "data", "first-seen.json");
const reportPath = join(appRoot, "artifacts", "jobs-refresh-report.json");
const extractionCache = fileExtractionCache(
  join(appRoot, ".cache", "extractions"),
);
/** Jev's account limit. */
const JEV_REQUESTS_PER_MINUTE = 1_200;
const MAX_CONCURRENCY = 4;
const SOURCE_TIMEOUT_MS = 45_000;
const LINKED_DESCRIPTION_TIMEOUT_MS = 15_000;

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
  // Multi-employer public boards whose adapters keep only WNY postings: the
  // StateJobsNY collector keeps the eight WNY counties' vacancies, and the
  // RecruitFront collector keeps configured WNY districts and drops any
  // posting a district places in a town outside WNY. Their towns (Batavia,
  // Albion, Warsaw, Jamestown) are WNY places free-text matching misses.
  "new-york-state-civil-service-employers-region-5-statejobs-ny-gov-employees-vacancytable-cfm",
  "western-new-york-school-districts-recruitfront-job-board",
]);

interface CliOptions {
  /** One source id or organization, or a comma-separated set of them. */
  sourceId: string | null;
  /** Read an isolated published baseline; allowed only for dry runs. */
  baselineDir: string | null;
  dryRun: boolean;
  validateOnly: boolean;
  acceptGrowth: boolean;
  /** A person reviewed the flagged source drops; publish them. */
  acceptDrop: boolean;
}

interface RefreshReport {
  generatedAt: string;
  mode: "refresh" | "dry-run" | "validate";
  requestedSource: string | null;
  previousPostingCount: number;
  publishedPostingCount: number;
  added: number;
  removed: number;
  /** Each job that left the snapshot and why. */
  removals: JobRemovalReport;
  validationErrors: string[];
  published: boolean;
  /**
   * Sources whose postings or employers fell past `SOURCE_DROP_LIMITS`; their
   * previous postings stay published until a person reruns with --accept-drop.
   */
  sourceDropFlags: string[];
  /**
   * Sources whose share of postings stating pay, work mode, employment type,
   * or a posted date fell more than 20 points since the previous snapshot.
   * A warning for data triage; unlike a count drop it never blocks
   * publishing, because the postings themselves are still real.
   */
  completenessDrift: CompletenessDrift[];
  sourceRuns: JobSourceRun[];
  /** Sources that waited out HTTP 429s, with the waits and total wait. */
  rateLimitWaits: Record<string, { waits: number; waitMs: number }>;
  facts: JobFactsReport | null;
  dedupe: JobDedupeReport | null;
  liveness: LivenessReport | null;
  classifications: JobClassificationReport | null;
  occupations: JobOccupationReport | null;
  unparsedDeadlineCount: number;
}

const rateLimitWaits: RefreshReport["rateLimitWaits"] = {};

function parseArgs(argv: readonly string[]): CliOptions {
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
    ? join(baselineDir, "jobs-snapshot.json")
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
  const path = baselineDir ? join(baselineDir, "first-seen.json") : ledgerPath;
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
    ? join(baselineDir, "job-descriptions.json")
    : descriptionsPath;
  if (!existsSync(path)) {
    if (baselineDir)
      throw new Error(`Missing experimental descriptions: ${path}`);
    return [];
  }
  return JobDescriptionsSchema.parse(JSON.parse(readFileSync(path, "utf8")))
    .descriptions;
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
  const { original, display, city, region } = posting.location;
  return (
    isWnyLocationText(
      [original, display, [city, region].filter(Boolean).join(", ")]
        .filter(Boolean)
        .join("; "),
    ) ||
    // Every registry employer hires in WNY; its US-remote roles are listed
    // and labeled Remote (jobScope.ts).
    isRemoteUsAtWnyCompany({ ...posting, sourceId: sourceIdFor(config) })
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
    .map((job) => publishedJob(job, checkedAt, "checked-at-source"));
}

/** Skip detail fetches for listings that are plainly outside WNY. */
function scopedConfig(config: RuntimeCollectorConfig): RuntimeCollectorConfig {
  if (
    (config.adapter !== "workday-cxs" &&
      config.adapter !== "successfactors-rss") ||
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
  acceptDrop: boolean,
): Promise<CollectedSourcePartition> {
  const sourceId = sourceIdFor(config);
  const organization = organizationFor(config);
  try {
    const result = await collectConfiguredSource(scopedConfig(config));
    if (result.evidence?.rateLimitWaits) {
      rateLimitWaits[sourceId] = {
        waits: result.evidence.rateLimitWaits,
        waitMs: result.evidence.rateLimitWaitMs ?? 0,
      };
    }
    const jobs = normalizedPublishedJobs(result.jobs, attemptedAt, config);
    const failureSummary = [...result.failures, ...result.detailFailures]
      .slice(0, 3)
      .map((failure) => failure.message)
      .join("; ");
    const authoritative =
      config.adapter !== "jsonld" && config.adapter !== "workable-xml-stream";
    return {
      sourceId,
      organization,
      collector: config.adapter,
      attemptedAt,
      status:
        authoritative || result.status === "failed" ? result.status : "partial",
      jobs,
      observed: result.jobs.length,
      reason: authoritative
        ? failureSummary || null
        : config.adapter === "workable-xml-stream"
          ? failureSummary ||
            "Global syndication inventory is not employer closure evidence"
          : "JSON-LD configuration proves a detail page, not a complete source inventory",
      authoritative,
      goneJobIds: result.goneDetails
        .map((failure) => stableJobId(sourceId, failure.externalId))
        .filter((id): id is string => id !== null),
      allowLargeIncrease: acceptGrowth,
      allowLargeDrop: acceptDrop,
      unparsedDeadlineCount: result.jobs.filter((job) =>
        hasUnparsedDeadline(job.deadline),
      ).length,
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
      authoritative:
        config.adapter !== "jsonld" && config.adapter !== "workable-xml-stream",
    };
  }
}

/**
 * The 43North board scan, plus the ids of listings whose linked posting
 * answered 404/410: a liveness strike each, without fetching them again.
 */
async function fortyThreeNorthPartition(
  attemptedAt: string,
  acceptGrowth: boolean,
  acceptDrop: boolean,
): Promise<{
  partition: CollectedSourcePartition;
  descriptionGone: Set<string>;
}> {
  const descriptionGone = new Set<string>();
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
    // The board lists roles without their text, and often without their
    // employment type; each employer's own hiring system has both. A posting
    // that can't be read keeps whatever the board supplied, if any.
    const described = await mapConcurrent(
      result.jobs,
      MAX_CONCURRENCY,
      async (raw) => {
        const linked = raw.applicationUrl
          ? await linkedPosting(raw.applicationUrl, {
              timeoutMs: LINKED_DESCRIPTION_TIMEOUT_MS,
            }).catch((error) => {
              const id = stableJobId(
                FORTY_THREE_NORTH_SOURCE_ID,
                raw.externalId,
              );
              if (
                id &&
                error instanceof CollectorError &&
                isGoneHttpError(error)
              ) {
                descriptionGone.add(id);
              }
              return null;
            })
          : null;
        return {
          ...raw,
          description: linked?.description ?? raw.description ?? null,
          employmentType: raw.employmentType ?? linked?.employmentType ?? null,
        };
      },
    );
    // A listing the board shows as accepting is current until its posting
    // says otherwise; one with a closed window stays expired.
    const jobs: PublishedJob[] = described.map((raw) =>
      publishedJob(
        normalizeJobPosting({
          ...raw,
          freshness: raw.freshness === "unknown" ? "current" : raw.freshness,
        }),
        attemptedAt,
        "source-reported",
      ),
    );
    const partition: CollectedSourcePartition = {
      sourceId: FORTY_THREE_NORTH_SOURCE_ID,
      organization: "43North",
      collector: "consider",
      attemptedAt,
      status: complete ? "complete" : "partial",
      jobs,
      observed: result.jobs.length,
      reason,
      // The board republishes employers' postings on its own schedule.
      authoritative: false,
      allowLargeIncrease: acceptGrowth,
      allowLargeDrop: acceptDrop,
      unparsedDeadlineCount: result.jobs.filter((job) =>
        hasUnparsedDeadline(job.deadline),
      ).length,
    };
    return { partition, descriptionGone };
  } catch (error) {
    return {
      partition: {
        sourceId: FORTY_THREE_NORTH_SOURCE_ID,
        organization: "43North",
        collector: "consider",
        attemptedAt,
        status: "failed",
        jobs: [],
        observed: 0,
        reason: error instanceof Error ? error.message : String(error),
        authoritative: false,
      },
      descriptionGone,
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

function requestedSources(options: CliOptions): string[] | null {
  if (!options.sourceId || options.sourceId === "all") {
    return null;
  }
  return options.sourceId
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Every Workday board is served by one rate-limited service, and collecting
 * boards side by side gets them all refused (HTTP 429). Workday boards share
 * one lane and run one after another; every other source gets its own lane.
 */
function collectionLanes(
  configs: readonly RuntimeCollectorConfig[],
): RuntimeCollectorConfig[][] {
  const lanes: RuntimeCollectorConfig[][] = configs
    .filter((config) => config.adapter !== "workday-cxs")
    .map((config) => [config]);
  const workday = configs.filter((config) => config.adapter === "workday-cxs");
  if (workday.length > 0) {
    // The longest lane starts first.
    lanes.unshift(workday);
  }
  return lanes;
}

function sourceSelection(options: CliOptions): RuntimeCollectorConfig[] {
  const requested = requestedSources(options);
  if (!requested) {
    return [...AUTOMATED_COLLECTOR_CONFIGS];
  }
  return AUTOMATED_COLLECTOR_CONFIGS.filter((config) =>
    [sourceIdFor(config), config.organization]
      .filter((value): value is string => Boolean(value))
      .some((value) => requested.includes(value.toLowerCase())),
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

/** Jobs in `before` that a pipeline stage left out of `after`. */
function droppedBy(
  before: readonly PublishedJob[],
  after: readonly PublishedJob[],
): PublishedJob[] {
  const kept = new Set(after);
  return before.filter((job) => !kept.has(job));
}

function emptySnapshot(now: Date): PublishedJobsSnapshot {
  return {
    schemaVersion: JOBS_SNAPSHOT_SCHEMA_VERSION,
    generatedAt: now.toISOString(),
    jobs: [],
    coverage: buildCoverage([], []),
    sourceRuns: [],
  };
}

function snapshotErrors(snapshot: PublishedJobsSnapshot): string[] {
  const parsed = PublishedJobsSnapshotSchema.safeParse(snapshot);
  const schemaErrors = parsed.success
    ? []
    : parsed.error.issues
        .slice(0, 5)
        .map((issue) => `schema: ${issue.path.join(".")}: ${issue.message}`);
  return [...schemaErrors, ...validatePublishedSnapshot(snapshot)];
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const now = new Date();
  const existing = readSnapshot(options.baselineDir);

  if (options.validateOnly) {
    if (!existing) {
      throw new Error(`No published snapshot at ${snapshotPath}`);
    }
    const validationErrors = snapshotErrors(existing);
    const report: RefreshReport = {
      generatedAt: now.toISOString(),
      mode: "validate",
      requestedSource: options.sourceId,
      previousPostingCount: existing.jobs.length,
      publishedPostingCount: existing.jobs.length,
      added: 0,
      removed: 0,
      removals: { byReason: {}, jobs: [] },
      validationErrors,
      published: false,
      sourceDropFlags: [],
      completenessDrift: [],
      sourceRuns: existing.sourceRuns,
      rateLimitWaits: {},
      facts: null,
      dedupe: null,
      liveness: null,
      classifications: null,
      occupations: null,
      unparsedDeadlineCount: 0,
    };
    atomicJsonWrite(reportPath, report);
    if (validationErrors.length > 0) {
      throw new Error(validationErrors.join("; "));
    }
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const baseline = existing ?? emptySnapshot(now);
  const attemptedAt = now.toISOString();
  const requested = requestedSources(options);
  const includeFortyThreeNorth =
    !requested ||
    requested.includes("43north") ||
    requested.includes(FORTY_THREE_NORTH_SOURCE_ID);
  const configs = sourceSelection(options);
  if (requested && !includeFortyThreeNorth && configs.length === 0) {
    throw new Error(`Unknown supported source: ${options.sourceId}`);
  }

  const configuredPartitions = (
    await mapConcurrent(
      collectionLanes(configs),
      MAX_CONCURRENCY,
      async (lane) => {
        const partitions: CollectedSourcePartition[] = [];
        for (const config of lane) {
          partitions.push(
            await configuredPartition(
              config,
              attemptedAt,
              options.acceptGrowth,
              options.acceptDrop,
            ),
          );
        }
        return partitions;
      },
    )
  ).flat();
  const fortyThreeNorth = includeFortyThreeNorth
    ? await fortyThreeNorthPartition(
        attemptedAt,
        options.acceptGrowth,
        options.acceptDrop,
      )
    : null;
  const partitions = [
    ...(fortyThreeNorth ? [fortyThreeNorth.partition] : []),
    ...configuredPartitions,
  ];

  let jobs = [...baseline.jobs];
  const attemptedRuns = new Map<string, JobSourceRun>();
  const removals: JobRemovalReasons = new Map();
  for (const partition of partitions) {
    const applied = applyCollectedPartition(jobs, partition, now);
    jobs = [
      ...jobs.filter((job) => job.sourceId !== partition.sourceId),
      ...applied.jobs,
    ];
    attemptedRuns.set(partition.sourceId, applied.run);
    for (const [key, reason] of applied.removals) {
      removals.set(key, reason);
    }
  }
  const unexpired = pruneExpiredUnattemptedJobs(
    jobs,
    new Set(attemptedRuns.keys()),
    now,
  );
  noteRemovals(removals, droppedBy(jobs, unexpired), "evidence-too-old");
  const optedIn = unexpired.filter((job) => !isEmployerOptedOut(job));
  noteRemovals(removals, droppedBy(unexpired, optedIn), "employer-opt-out");
  const listable = optedIn.filter((job) => !isFromPausedSource(job));
  noteRemovals(removals, droppedBy(optedIn, listable), "source-paused");
  const unique = dedupePublishedJobs(listable);
  const activeJobs = unique.filter((job) => isPostingActiveAtRead(job, now));
  noteRemovals(removals, droppedBy(unique, activeJobs), "deadline-passed");
  // Without TYPESAFE_API_KEY only cached decisions apply; everything else
  // keeps what the previous snapshot had.
  const jev = jevRunner();
  const run = jev ? rateLimited(jev, JEV_REQUESTS_PER_MINUTE) : null;
  const deduped = await dedupeCrossSourceJobs(activeJobs, {
    run,
    cache: extractionCache,
  });
  noteRemovals(
    removals,
    droppedBy(activeJobs, deduped.jobs),
    "merged-duplicate",
  );
  // Absence from these sources proves nothing, so their postings are checked
  // one by one.
  const unverifiedSources = new Set(
    partitions
      .filter((partition) => !partition.authoritative)
      .map((partition) => partition.sourceId),
  );
  const ledger = readLedger(options.baselineDir);
  const liveness = await checkJobLiveness(
    deduped.jobs.filter((job) => unverifiedSources.has(job.sourceId)),
    {
      run,
      cache: extractionCache,
      fetch: { timeoutMs: LINKED_DESCRIPTION_TIMEOUT_MS },
      descriptionGone: fortyThreeNorth?.descriptionGone,
    },
  );
  const strikes = advanceLivenessStrikes(
    ledger?.liveness ?? {},
    liveness.checks,
    new Set(deduped.jobs.map(jobKey)),
    attemptedAt,
    liveness.stats,
  );
  const liveJobs = deduped.jobs.filter((job) => !strikes.dead.has(jobKey(job)));
  noteRemovals(
    removals,
    droppedBy(deduped.jobs, liveJobs),
    "failed-liveness-check",
  );
  const withFacts = await refreshJobFacts(liveJobs, baseline.jobs, {
    run,
    cache: extractionCache,
    now,
  });
  // A deadline read from the description can close a job the hiring
  // system's fields left open.
  const openJobs = withFacts.jobs.filter((job) =>
    isPostingActiveAtRead(job, now),
  );
  noteRemovals(
    removals,
    droppedBy(withFacts.jobs, openJobs),
    "deadline-passed",
  );
  const classified = await refreshJobClassifications(openJobs, baseline.jobs, {
    run,
    cache: extractionCache,
  });
  const coded = await refreshJobOccupations(classified.jobs, baseline.jobs, {
    run,
    cache: extractionCache,
  });
  // Full text goes to its own artifact that only job pages load, so the
  // snapshot every jobs surface reads stays small.
  const descriptions: JobDescriptions = {
    schemaVersion: JOB_DESCRIPTIONS_SCHEMA_VERSION,
    generatedAt: attemptedAt,
    descriptions: publishedDescriptions(
      coded.jobs,
      readDescriptions(options.baselineDir),
    ),
  };
  jobs = coded.jobs.map((job) => ({ ...job, description: null }));

  const sourceRuns = assembleSourceRuns(
    jobs,
    baseline.sourceRuns,
    attemptedRuns,
  );
  const candidate: PublishedJobsSnapshot = {
    schemaVersion: JOBS_SNAPSHOT_SCHEMA_VERSION,
    generatedAt: attemptedAt,
    jobs,
    coverage: buildCoverage(jobs, sourceRuns),
    sourceRuns,
  };
  const validationErrors = snapshotErrors(candidate);
  const comparableBaseline = pruneExpiredUnattemptedJobs(
    baseline.jobs,
    new Set(attemptedRuns.keys()),
    now,
  ).filter((job) => isPostingActiveAtRead(job, now));
  const dropError = aggregateDropError(
    comparableBaseline,
    candidate.jobs,
    removals,
  );
  if (dropError) {
    validationErrors.push(dropError);
  }

  const sourceDropFlags = [...attemptedRuns.values()]
    .filter((run) => run.reason?.startsWith(SUSPICIOUS_DROP_REASON))
    .map((run) => `${run.organization} (${run.sourceId}): ${run.reason}`);
  for (const flag of sourceDropFlags) {
    console.warn(`REVIEW: ${flag}`);
  }
  const drift = completenessDrift(baseline.jobs, candidate.jobs);
  for (const entry of drift) {
    console.warn(`REVIEW completeness: ${describeCompletenessDrift(entry)}`);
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
    removals: summarizeRemovals(baseline.jobs, candidate.jobs, removals),
    validationErrors,
    published: !options.dryRun && validationErrors.length === 0,
    sourceDropFlags,
    completenessDrift: drift,
    sourceRuns,
    rateLimitWaits,
    facts: withFacts.report,
    dedupe: deduped.report,
    liveness: strikes.report,
    classifications: classified.report,
    occupations: coded.report,
    unparsedDeadlineCount: partitions.reduce(
      (sum, partition) => sum + (partition.unparsedDeadlineCount ?? 0),
      0,
    ),
  };
  atomicJsonWrite(reportPath, report);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }
  if (!options.dryRun) {
    atomicJsonWrite(snapshotPath, candidate);
    atomicJsonWrite(descriptionsPath, descriptions);
    writeJobOrganizationCatalog(
      organizationSnapshotPath,
      candidate.jobs,
      candidate.generatedAt,
    );
    // data:changes rebuilds a missing ledger from history; strikes wait
    // until it exists.
    if (ledger) {
      atomicJsonWrite(ledgerPath, { ...ledger, liveness: strikes.strikes });
    }
  }
  console.log(JSON.stringify(report, null, 2));
}

await main();

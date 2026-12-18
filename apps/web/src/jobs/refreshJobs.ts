import {
  jobSourcePolicy,
  FORTY_THREE_NORTH_SOURCE,
  FORTY_THREE_NORTH_COLLECTION,
} from "./sourceRegistry";

import { type FirstSeenLedger } from "@/changes/firstSeen";
import { jobKey } from "@/changes/jobs";
import { collectConfiguredSource } from "@/jobs/acquisition";
import {
  hasUnparsedDeadline,
  isPostingActiveAtRead,
} from "@/jobs/activeEvidence";
import {
  refreshJobClassifications,
  type JobClassificationReport,
} from "@/jobs/classify";
import { COLLECTOR_PAY_PROVENANCE } from "@/jobs/collectorAdapters";
import { AUTOMATED_COLLECTOR_CONFIGS } from "@/jobs/collectorConfigs";
import {
  collectConsiderJobsResult,
  considerScanCompleteness,
} from "@/jobs/collectors/consider";
import { collectorFailure } from "@/jobs/collectors/http";
import { linkedPosting } from "@/jobs/collectors/linkedDescription";
import type { RuntimeCollectorConfig } from "@/jobs/collectorTypes";
import { completenessDrift, type CompletenessDrift } from "@/jobs/completeness";
import {
  dedupeCrossSourceJobs,
  type JobDedupeReport,
} from "@/jobs/crossSourceDedupe";
import { descriptionMarkdown } from "@/jobs/description";
import { publishedDescriptions } from "@/jobs/descriptions";
import {
  JOB_DESCRIPTIONS_SCHEMA_VERSION,
  type JobDescriptions,
} from "@/jobs/descriptionsSchema";
import { isEmployerOptedOut } from "@/jobs/employerOptOuts";
import { publishedJob } from "@/jobs/facts";
import { refreshJobFacts, type JobFactsReport } from "@/jobs/factsRefresh";
import { isWnyLocationText, mayBeWnyListing } from "@/jobs/geography";
import { isRemoteUsAtWnyCompany } from "@/jobs/jobScope";
import {
  advanceLivenessStrikes,
  checkJobLiveness,
  type LivenessReport,
} from "@/jobs/liveness";
import { normalizeJobPosting, stableJobId } from "@/jobs/normalize";
import {
  refreshJobOccupations,
  type JobOccupationReport,
} from "@/jobs/occupationCoding";
import { isFromPausedSource } from "@/jobs/pausedSources";
import {
  aggregateDropError,
  applyCollectedPartition,
  assembleSourceRuns,
  buildCoverage,
  dedupePublishedJobs,
  noteRemovals,
  pruneExpiredUnattemptedJobs,
  summarizeRemovals,
  validatePublishedSnapshot,
  type CollectedSourcePartition,
  type JobRemovalReasons,
  type JobRemovalReport,
} from "@/jobs/refresh";
import {
  JOBS_SNAPSHOT_SCHEMA_VERSION,
  PublishedJobsSnapshotSchema,
  type JobSourceRun,
  type NormalizedJobPosting,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "@/jobs/schema";
import { FORTY_THREE_NORTH_SOURCE_ID } from "@/jobs/sourceRegistry";
import type { RawJobPosting, RawJobSource } from "@/jobs/types";
import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  isGoneHttpError,
} from "@/lib/http/collectionTransport";
import type { ExtractionCache } from "@/services/groundedExtraction";
import { mapLimited, type JevRunner } from "@/services/jev";

const MAX_CONCURRENCY = 4;
const SOURCE_TIMEOUT_MS = 45_000;
const LINKED_DESCRIPTION_TIMEOUT_MS = 15_000;

export interface JobsRefreshOptions {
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

export interface RefreshReport {
  sourceFailures?: Record<string, readonly CollectorFailure[]>;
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
  if (jobSourcePolicy(sourceIdFor(config))?.localInventory === true) {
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
      normalizeJobPosting(
        {
          ...raw,
          source,
          sourceId: sourceIdFor(config),
          sector: source.sector,
          sourceTier: source.sourceTier,
          freshness: raw.freshness ?? "current",
        },
        COLLECTOR_PAY_PROVENANCE[config.adapter],
      ),
    )
    .filter((job) => isPostingActiveAtRead(job, now))
    .filter((job) => isWnyPosting(job, config))
    .map((job) =>
      publishedJob(
        job,
        checkedAt,
        config.adapter === "direct-employers"
          ? "source-reported"
          : "checked-at-source",
        descriptionMarkdown,
      ),
    );
}

/** Skip detail fetches for listings that are plainly outside WNY. */
function scopedConfig(config: RuntimeCollectorConfig): RuntimeCollectorConfig {
  if (
    (config.adapter !== "workday-cxs" &&
      config.adapter !== "successfactors-rss") ||
    jobSourcePolicy(sourceIdFor(config))?.localInventory === true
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
  rateLimitWaits: RefreshReport["rateLimitWaits"],
  collectSource: typeof collectConfiguredSource,
): Promise<CollectedSourcePartition> {
  const sourceId = sourceIdFor(config);
  const organization = organizationFor(config);
  try {
    const result = await collectSource(scopedConfig(config));
    if (result.evidence?.rateLimitWaits) {
      // A retried source adds its second attempt's waits to its first's.
      const earlier = rateLimitWaits[sourceId];
      rateLimitWaits[sourceId] = {
        waits: (earlier?.waits ?? 0) + result.evidence.rateLimitWaits,
        waitMs: (earlier?.waitMs ?? 0) + (result.evidence.rateLimitWaitMs ?? 0),
      };
    }
    const jobs = normalizedPublishedJobs(result.jobs, attemptedAt, config);
    const failureSummary = [...result.failures, ...result.detailFailures]
      .slice(0, 3)
      .map((failure) => failure.message)
      .join("; ");
    const authoritative = jobSourcePolicy(sourceId)?.authoritative ?? false;
    // A complete syndication scan establishes board membership, not employer closure.
    const inventory = authoritative || config.adapter === "direct-employers";
    return {
      sourceId,
      organization,
      failures: [...result.failures, ...result.detailFailures],
      collector: config.adapter,
      attemptedAt,
      status:
        inventory || result.status === "failed" ? result.status : "partial",
      jobs,
      observed: result.jobs.length,
      reason: inventory
        ? failureSummary || null
        : "JSON-LD configuration proves a detail page, not a complete source inventory",
      authoritative,
      verifiedSitemap:
        config.adapter === "workday-cxs" && config.discovery === "sitemap",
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
      failures: [collectorFailure(error, "listing")],
      jobs: [],
      observed: 0,
      reason: error instanceof Error ? error.message : String(error),
      authoritative: jobSourcePolicy(sourceId)?.authoritative ?? false,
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
      ...FORTY_THREE_NORTH_SOURCE,
      verifiedAt: attemptedAt.slice(0, 10),
    };
    const result = await collectConsiderJobsResult(
      {
        source,
        ...FORTY_THREE_NORTH_COLLECTION,
      },
      { timeoutMs: SOURCE_TIMEOUT_MS, maxResponseBytes: 8_000_000 },
    );
    const { complete, reason } = considerScanCompleteness(result);
    // The board lists roles without their text, and often without their
    // employment type; each employer's own hiring system has both. A posting
    // that can't be read keeps whatever the board supplied, if any.
    const described = await mapLimited(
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
        normalizeJobPosting(
          {
            ...raw,
            freshness: raw.freshness === "unknown" ? "current" : raw.freshness,
          },
          COLLECTOR_PAY_PROVENANCE.consider,
        ),
        attemptedAt,
        "source-reported",
        descriptionMarkdown,
      ),
    );
    const partition: CollectedSourcePartition = {
      sourceId: FORTY_THREE_NORTH_SOURCE_ID,
      organization: "43North",
      collector: "consider",
      attemptedAt,
      status: complete ? "complete" : "partial",
      failures: [...result.failures, ...result.detailFailures],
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
        failures: [collectorFailure(error, "listing")],
        jobs: [],
        observed: 0,
        reason: error instanceof Error ? error.message : String(error),
        authoritative: false,
      },
      descriptionGone,
    };
  }
}

function requestedSources(options: JobsRefreshOptions): string[] | null {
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

/** How long a lane rests before retrying the sources a 429 stopped. */
export const RATE_LIMIT_RETRY_COOLDOWN_MS = 90_000;

/**
 * A source that failed because the host (or its robots.txt) said 429. A bot
 * challenge also arrives as a 429, but resting 90s does not lift it, so a
 * source a challenge stopped is not retried.
 */
function failedOnRateLimit(partition: CollectedSourcePartition): boolean {
  const failures = partition.failures ?? [];
  return (
    partition.status === "failed" &&
    !failures.some((failure) => failure.code === "challenged") &&
    failures.some((failure) => failure.httpStatus === 429)
  );
}

/**
 * Tries each source a 429 stopped once more, after the lane has rested; a
 * second failure stands, and keeps the source's previous postings as any
 * failure does.
 */
async function retryRateLimited(
  lane: readonly RuntimeCollectorConfig[],
  partitions: CollectedSourcePartition[],
  collect: (
    config: RuntimeCollectorConfig,
  ) => Promise<CollectedSourcePartition>,
  sleep: (ms: number) => Promise<void>,
): Promise<CollectedSourcePartition[]> {
  const limited = partitions.flatMap((partition, index) =>
    failedOnRateLimit(partition) ? [index] : [],
  );
  if (limited.length === 0) {
    return partitions;
  }
  await sleep(RATE_LIMIT_RETRY_COOLDOWN_MS);
  const retried = [...partitions];
  for (const index of limited) {
    const config = lane[index];
    if (config) {
      retried[index] = await collect(config);
    }
  }
  return retried;
}

function sourceSelection(
  options: JobsRefreshOptions,
): RuntimeCollectorConfig[] {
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

export interface JobsRefreshInput {
  collectSource?: typeof collectConfiguredSource;
  /** Waits out the rate-limit cooldown; tests pass a virtual one. */
  sleep?: (ms: number) => Promise<void>;
  options: JobsRefreshOptions;
  existing: PublishedJobsSnapshot | null;
  ledger: FirstSeenLedger | null;
  previousDescriptions: JobDescriptions["descriptions"];
  now: Date;
  run: JevRunner | null;
  extractionCache: ExtractionCache;
}

export async function refreshJobs({
  collectSource = collectConfiguredSource,
  sleep = (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  options,
  existing,
  ledger,
  previousDescriptions,
  now,
  run,
  extractionCache,
}: JobsRefreshInput) {
  const rateLimitWaits: RefreshReport["rateLimitWaits"] = {};
  if (options.validateOnly) {
    if (!existing) {
      throw new Error("No published snapshot");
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
    return { report, snapshot: null, descriptions: null, ledger: null };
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

  const collectPartition = (config: RuntimeCollectorConfig) =>
    configuredPartition(
      config,
      attemptedAt,
      options.acceptGrowth,
      options.acceptDrop,
      rateLimitWaits,
      collectSource,
    );
  const configuredPartitions = (
    await mapLimited(
      collectionLanes(configs),
      MAX_CONCURRENCY,
      async (lane) => {
        const partitions: CollectedSourcePartition[] = [];
        for (const config of lane) {
          partitions.push(await collectPartition(config));
        }
        return retryRateLimited(lane, partitions, collectPartition, sleep);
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
  const reviewSources = new Set<string>();
  const removals: JobRemovalReasons = new Map();
  const priorRuns = new Map(
    baseline.sourceRuns.map((sourceRun) => [sourceRun.sourceId, sourceRun]),
  );
  for (const partition of partitions) {
    const applied = applyCollectedPartition(
      jobs,
      partition,
      now,
      priorRuns.get(partition.sourceId) ?? null,
    );
    jobs = [
      ...jobs.filter((job) => job.sourceId !== partition.sourceId),
      ...applied.jobs,
    ];
    attemptedRuns.set(partition.sourceId, applied.run);
    if (applied.requiresReview) {
      reviewSources.add(partition.sourceId);
    }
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
  const liveness = await checkJobLiveness(
    deduped.jobs.filter((job) => unverifiedSources.has(job.sourceId)),
    {
      run,
      cache: extractionCache,
      fetch: { timeoutMs: LINKED_DESCRIPTION_TIMEOUT_MS },
      observations: new Map(
        [...(fortyThreeNorth?.descriptionGone ?? [])].map(
          (key) =>
            [key, { signal: "dead", evidence: "description-gone" }] as const,
        ),
      ),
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
    descriptions: publishedDescriptions(coded.jobs, previousDescriptions),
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
    .filter((run) => reviewSources.has(run.sourceId))
    .map((run) => `${run.organization} (${run.sourceId}): ${run.reason}`);
  const drift = completenessDrift(baseline.jobs, candidate.jobs);

  const previousIds = identities(baseline.jobs);
  const candidateIds = identities(candidate.jobs);
  const sourceFailures = Object.fromEntries(
    partitions
      .filter((partition) => partition.failures?.length)
      .map((partition) => [partition.sourceId, partition.failures!]),
  );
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
  if (Object.keys(sourceFailures).length) {
    report.sourceFailures = sourceFailures;
  }
  return {
    report,
    snapshot: candidate,
    descriptions,
    ledger: ledger ? { ...ledger, liveness: strikes.strikes } : null,
  };
}

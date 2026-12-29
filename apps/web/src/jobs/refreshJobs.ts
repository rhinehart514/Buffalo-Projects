import { type FirstSeenLedger } from "@/changes/firstSeen";
import { collectConfiguredSource } from "@/jobs/acquisition";
import {
  hasUnparsedDeadline,
  isPostingActiveAtRead,
} from "@/jobs/activeEvidence";
import {
  refreshJobClassifications,
  type JobClassificationReport,
} from "@/jobs/classify";
import {
  JOB_COLLECTORS,
  type RuntimeCollectorConfig,
} from "@/jobs/collectorAdapters";
import { AUTOMATED_COLLECTOR_CONFIGS } from "@/jobs/collectorConfigs";
import { collectorFailure } from "@/jobs/collectors/http";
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
import { isCollectedPlace } from "@/jobs/jobScope";
import {
  advanceLivenessStrikes,
  checkJobLiveness,
  type LivenessReport,
} from "@/jobs/liveness";
import { normalizeJobPosting } from "@/jobs/normalize";
import {
  refreshJobOccupations,
  type JobOccupationReport,
} from "@/jobs/occupationCoding";
import { placedReads, type OutsidePostings } from "@/jobs/outsidePostings";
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
import {
  secondLook,
  type ReadPosting,
  type SecondLook,
} from "@/jobs/secondLook";
import { jobSourcePolicy } from "@/jobs/sourceRegistry";
import type { RawJobPosting, RawJobSource } from "@/jobs/types";
import type { CollectorFailure } from "@/lib/http/collectionFailure";
import { jobKey, stableJobId } from "@/publicData/jobIds";
import type { ExtractionCache } from "@/services/groundedExtraction";
import { mapLimited, type JevRunner } from "@/services/jev";

/**
 * Sources read at once; hostThrottle keeps each host to its own limit.
 * Measured 12/25/2026 over 138 sources: 8 took 32 minutes against 35 at 4,
 * with the same peak memory and no host asked twice at once. One source (22
 * minutes, one request a second) sets the floor. Simulated at 500 sources
 * from those timings, 4 takes about 39 minutes and 8 about 28.
 */
const MAX_CONCURRENCY = 8;
const LIVENESS_TIMEOUT_MS = 15_000;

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

interface RefreshReport {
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
  /** Drops checked posting by posting, with what the pages said. */
  secondLooks?: SecondLook[];
  /**
   * Sources whose share of postings stating pay, work mode, employment type,
   * or a posted date fell more than 20 points since the previous snapshot.
   * A warning for data triage; unlike a count drop it never blocks
   * publishing, because the postings themselves are still real.
   */
  completenessDrift: CompletenessDrift[];
  sourceRuns: JobSourceRun[];
  /** Wall time each source's collection took, retries included. */
  sourceDurationsMs?: Record<string, number>;
  /** Sources that waited out HTTP 429s, with the waits and total wait. */
  rateLimitWaits: Record<string, { waits: number; waitMs: number }>;
  /** Listed postings not read because an earlier run read them as outside WNY. */
  knownOutside: Record<string, number>;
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

function sourceFor(
  config: RuntimeCollectorConfig,
  checkedAt: string,
): RawJobSource {
  if (!config.source) {
    throw new Error(`Collector config has no source: ${sourceIdFor(config)}`);
  }
  return {
    ...config.source,
    // A source registered without a review date is verified by this read.
    verifiedAt: config.source.verifiedAt ?? checkedAt.slice(0, 10),
  };
}

function organizationFor(config: RuntimeCollectorConfig): string {
  return (
    config.organization ?? config.source?.organization ?? sourceIdFor(config)
  );
}

function normalizedJobs(
  rawJobs: readonly RawJobPosting[],
  checkedAt: string,
  config: RuntimeCollectorConfig,
): NormalizedJobPosting[] {
  const source = sourceFor(config, checkedAt);
  return rawJobs.map((raw) =>
    normalizeJobPosting({
      ...raw,
      source,
      sourceId: sourceIdFor(config),
      sector: source.sector,
      sourceTier: source.sourceTier,
      freshness: raw.freshness ?? "current",
    }),
  );
}

function toPublishedJobs(
  normalized: readonly NormalizedJobPosting[],
  checkedAt: string,
  config: RuntimeCollectorConfig,
): PublishedJob[] {
  const now = new Date(checkedAt);
  return normalized
    .filter((job) => isPostingActiveAtRead(job, now))
    .filter(isCollectedPlace)
    .map((job) =>
      publishedJob(
        job,
        checkedAt,
        JOB_COLLECTORS[config.adapter].syndicated
          ? "source-reported"
          : "checked-at-source",
        descriptionMarkdown,
      ),
    );
}

/** A source's raw postings as the refresh would publish them. */
export function normalizedPublishedJobs(
  rawJobs: readonly RawJobPosting[],
  checkedAt: string,
  config: RuntimeCollectorConfig,
): PublishedJob[] {
  return toPublishedJobs(
    normalizedJobs(rawJobs, checkedAt, config),
    checkedAt,
    config,
  );
}

function jobIds(
  sourceId: string,
  externalIds: readonly (string | null)[],
): string[] {
  return externalIds
    .map((externalId) => stableJobId(sourceId, externalId))
    .filter((id): id is string => id !== null);
}

async function configuredPartition(
  config: RuntimeCollectorConfig,
  attemptedAt: string,
  acceptGrowth: boolean,
  acceptDrop: boolean,
  rateLimitWaits: RefreshReport["rateLimitWaits"],
  collectSource: typeof collectConfiguredSource,
  judge: { run: JevRunner | null; cache: ExtractionCache },
  knownOutside: RefreshReport["knownOutside"],
  outsidePostings: OutsidePostings | undefined,
  publishedIds: ReadonlySet<string | null>,
): Promise<CollectedSourcePartition> {
  const sourceId = sourceIdFor(config);
  const organization = organizationFor(config);
  try {
    const outside = outsidePostings?.forSource(
      sourceId,
      JSON.stringify([config, jobSourcePolicy(sourceId)]),
    );
    const result = await collectSource(
      outside ? { ...config, outsidePostings: outside } : config,
      { judge },
    );
    if (result.evidence?.rateLimitWaits) {
      // A retried source adds its second attempt's waits to its first's.
      const earlier = rateLimitWaits[sourceId];
      rateLimitWaits[sourceId] = {
        waits: (earlier?.waits ?? 0) + result.evidence.rateLimitWaits,
        waitMs: (earlier?.waitMs ?? 0) + (result.evidence.rateLimitWaitMs ?? 0),
      };
    }
    const normalized = normalizedJobs(result.jobs, attemptedAt, config);
    outside?.remember(placedReads(result.jobs, normalized, publishedIds));
    if (result.knownOutsideCount) {
      knownOutside[sourceId] = result.knownOutsideCount;
    }
    const jobs = toPublishedJobs(normalized, attemptedAt, config);
    const failureSummary = [...result.failures, ...result.detailFailures]
      .slice(0, 3)
      .map((failure) => failure.message)
      .join("; ");
    const scan = result.accounted
      ? {
          status: result.accounted.complete
            ? ("complete" as const)
            : ("partial" as const),
          reason: result.accounted.reason,
        }
      : { status: result.status, reason: failureSummary || null };
    const authoritative = jobSourcePolicy(sourceId)?.authoritative ?? false;
    // A republisher's complete scan establishes board membership, not
    // employer closure.
    const inventory =
      authoritative || JOB_COLLECTORS[config.adapter].syndicated === true;
    return {
      sourceId,
      organization,
      failures: [...result.failures, ...result.detailFailures],
      collector: config.adapter,
      attemptedAt,
      status: inventory || scan.status === "failed" ? scan.status : "partial",
      jobs,
      observed: result.jobs.length + (result.knownOutsideCount ?? 0),
      reason: inventory
        ? scan.reason
        : "JSON-LD configuration proves a detail page, not a complete source inventory",
      authoritative,
      verifiedSitemap: result.verifiedSitemap ?? false,
      goneJobIds: jobIds(
        sourceId,
        result.goneDetails.map((failure) => failure.externalId),
      ),
      goneLinkJobIds: jobIds(sourceId, result.goneLinks ?? []),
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
 * Sources one rate-limited service answers for share a lane and run one after
 * another, because collecting them side by side gets them all refused (HTTP
 * 429); every other source gets its own.
 */
function collectionLanes(
  configs: readonly RuntimeCollectorConfig[],
): RuntimeCollectorConfig[][] {
  const shared = new Map<string, RuntimeCollectorConfig[]>();
  const own: RuntimeCollectorConfig[][] = [];
  for (const config of configs) {
    const { lane } = JOB_COLLECTORS[config.adapter];
    if (lane) {
      shared.set(lane, [...(shared.get(lane) ?? []), config]);
    } else {
      own.push([config]);
    }
  }
  // The longest lanes start first.
  return [...shared.values(), ...own];
}

/** How long a lane rests before retrying the sources a 429 stopped. */
const RATE_LIMIT_RETRY_COOLDOWN_MS = 90_000;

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
  /** Reads a posting's page for a second look at a drop; none, no second look. */
  readPosting?: ReadPosting;
  options: JobsRefreshOptions;
  existing: PublishedJobsSnapshot | null;
  ledger: FirstSeenLedger | null;
  previousDescriptions: JobDescriptions["descriptions"];
  now: Date;
  run: JevRunner | null;
  extractionCache: ExtractionCache;
  /** Postings earlier runs read as outside WNY; without it every page is read. */
  outsidePostings?: OutsidePostings;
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
  readPosting,
  outsidePostings,
}: JobsRefreshInput) {
  const rateLimitWaits: RefreshReport["rateLimitWaits"] = {};
  const knownOutside: RefreshReport["knownOutside"] = {};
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
      knownOutside: {},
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
  const configs = sourceSelection(options);
  if (requested && configs.length === 0) {
    throw new Error(`Unknown supported source: ${options.sourceId}`);
  }

  const sourceDurationsMs: Record<string, number> = {};
  const publishedIds = new Set(baseline.jobs.map((job) => job.id));
  const collectPartition = async (config: RuntimeCollectorConfig) => {
    const started = performance.now();
    const partition = await configuredPartition(
      config,
      attemptedAt,
      options.acceptGrowth,
      options.acceptDrop,
      rateLimitWaits,
      collectSource,
      { run, cache: extractionCache },
      knownOutside,
      outsidePostings,
      publishedIds,
    );
    const sourceId = sourceIdFor(config);
    sourceDurationsMs[sourceId] =
      (sourceDurationsMs[sourceId] ?? 0) +
      Math.round(performance.now() - started);
    return partition;
  };
  const partitions = (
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
  let jobs = [...baseline.jobs];
  const attemptedRuns = new Map<string, JobSourceRun>();
  const reviewSources = new Set<string>();
  const removals: JobRemovalReasons = new Map();
  const priorRuns = new Map(
    baseline.sourceRuns.map((sourceRun) => [sourceRun.sourceId, sourceRun]),
  );
  const secondLooks: SecondLook[] = [];
  for (let partition of partitions) {
    const config = configs.find(
      (entry) => sourceIdFor(entry) === partition.sourceId,
    );
    const second =
      readPosting && config
        ? await secondLook(jobs, partition, {
            now,
            readPosting,
            reread: () => collectPartition(config),
          })
        : null;
    if (second) {
      partition = second.partition;
      secondLooks.push(second.look);
    }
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
    // A complete scan that was still held back may have misread its places.
    if (partition.status === "complete" && applied.run.status !== "healthy") {
      outsidePostings?.forget(partition.sourceId);
    }
    for (const [key, reason] of applied.removals) {
      removals.set(key, reason);
    }
  }
  outsidePostings?.save();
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
      fetch: { timeoutMs: LIVENESS_TIMEOUT_MS },
      observations: new Map(
        partitions
          .flatMap((partition) => partition.goneLinkJobIds ?? [])
          .map(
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

  const previousIds = new Set(baseline.jobs.map(jobKey));
  const candidateIds = new Set(candidate.jobs.map(jobKey));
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
    sourceDurationsMs,
    rateLimitWaits,
    knownOutside,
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
  if (secondLooks.length) {
    report.secondLooks = secondLooks;
  }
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

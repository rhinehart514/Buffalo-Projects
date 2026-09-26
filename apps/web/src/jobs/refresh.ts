import {
  JOBS_SNAPSHOT_SCHEMA_VERSION,
  type JobSourceRun,
  type JobsSnapshotCoverage,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "./schema";
import { normalizeSafeUrl } from "./urlSafety";

import { validateSourceLedgerRuns } from "@/publicData/sourceLedger";

export const FORTY_THREE_NORTH_SOURCE_ID = "43north-jobs-43north-org-jobs";

export const MAX_RETAINED_SOURCE_AGE_MS = 14 * 24 * 60 * 60 * 1_000;

export interface CollectedSourcePartition {
  sourceId: string;
  organization: string;
  collector: string;
  attemptedAt: string;
  status: "complete" | "partial" | "failed";
  jobs: PublishedJob[];
  observed: number;
  reason: string | null;
  allowLargeIncrease?: boolean;
  unparsedDeadlineCount?: number;
}

function timestamp(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function canonicalListingKey(
  value: string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(?:utm_|fbclid$|gclid$|msclkid$|ref$|source$)/i.test(key))
        {url.searchParams.delete(key);}
    }
    url.searchParams.sort();
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    url.pathname = url.pathname.replace(/\/{2,}/g, "/").replace(/\/$/, "");
    return `${url.hostname}${url.pathname}${url.search}`.toLowerCase();
  } catch {
    return null;
  }
}

function jobIdentity(job: PublishedJob): string {
  return (
    canonicalListingKey(job.applicationUrl) ??
    canonicalListingKey(job.url) ??
    job.id ??
    `${job.sourceId}:${job.externalId ?? job.title ?? "unknown"}`
  );
}

function evidenceWeight(job: PublishedJob): number {
  switch (job.evidenceBasis) {
    case "checked-at-source":
      return 3;
    case "source-reported":
      return 2;
    case "retained-after-failure":
      return 1;
  }
}

/**
 * The employer's own hiring system is the authority for its postings: the
 * 43North board republishes them without the description, and has carried
 * annual salaries labeled as hourly pay.
 */
function preferredJob(left: PublishedJob, right: PublishedJob): PublishedJob {
  const leftIsBoard = left.sourceId === FORTY_THREE_NORTH_SOURCE_ID;
  const rightIsBoard = right.sourceId === FORTY_THREE_NORTH_SOURCE_ID;
  if (leftIsBoard !== rightIsBoard) {
    return leftIsBoard ? right : left;
  }
  const weightDifference = evidenceWeight(left) - evidenceWeight(right);
  if (weightDifference !== 0) {
    return weightDifference > 0 ? left : right;
  }
  const leftChecked = timestamp(left.checkedAt) ?? 0;
  const rightChecked = timestamp(right.checkedAt) ?? 0;
  if (leftChecked !== rightChecked) {
    return leftChecked > rightChecked ? left : right;
  }
  const leftTier = left.sourceTier === "canonical-employer" ? 1 : 0;
  const rightTier = right.sourceTier === "canonical-employer" ? 1 : 0;
  if (leftTier !== rightTier) {
    return leftTier > rightTier ? left : right;
  }
  return `${left.sourceId}:${left.id ?? ""}`.localeCompare(
    `${right.sourceId}:${right.id ?? ""}`,
  ) <= 0
    ? left
    : right;
}

export function sortPublishedJobs(
  jobs: readonly PublishedJob[],
): PublishedJob[] {
  return [...jobs].sort(
    (left, right) =>
      (
        left.source.organization ??
        left.employer ??
        left.sourceId
      ).localeCompare(
        right.source.organization ?? right.employer ?? right.sourceId,
      ) ||
      (left.title ?? "").localeCompare(right.title ?? "") ||
      jobIdentity(left).localeCompare(jobIdentity(right)),
  );
}

export function dedupePublishedJobs(
  jobs: readonly PublishedJob[],
): PublishedJob[] {
  const byIdentity = new Map<string, PublishedJob>();
  for (const job of jobs) {
    const identity = jobIdentity(job);
    const existing = byIdentity.get(identity);
    byIdentity.set(identity, existing ? preferredJob(existing, job) : job);
  }
  return sortPublishedJobs([...byIdentity.values()]);
}

function publishableJob(job: PublishedJob): boolean {
  const applicationUrl = normalizeSafeUrl(job.applicationUrl);
  return Boolean(
    job.id &&
    job.sourceId.trim() &&
    job.title?.trim() &&
    job.employer?.trim() &&
    applicationUrl &&
    job.freshness !== "expired" &&
    job.freshness !== "stale" &&
    timestamp(job.checkedAt) !== null,
  );
}

function lastCheckedAt(jobs: readonly PublishedJob[]): number | null {
  const values = jobs
    .map((job) => timestamp(job.checkedAt))
    .filter((value): value is number => value !== null);
  return values.length > 0 ? Math.max(...values) : null;
}

export function retainablePreviousJobs(
  jobs: readonly PublishedJob[],
  now: Date,
): PublishedJob[] {
  const checkedAt = lastCheckedAt(jobs);
  if (
    checkedAt === null ||
    now.getTime() - checkedAt > MAX_RETAINED_SOURCE_AGE_MS
  ) {
    return [];
  }
  return jobs.map((job) => ({
    ...job,
    evidenceBasis: "retained-after-failure",
  }));
}

export function pruneExpiredUnattemptedJobs(
  jobs: readonly PublishedJob[],
  attemptedSourceIds: ReadonlySet<string>,
  now: Date,
): PublishedJob[] {
  return jobs.filter((job) => {
    if (attemptedSourceIds.has(job.sourceId)) {
      return true;
    }
    const checkedAt = timestamp(job.checkedAt);
    return (
      checkedAt !== null &&
      now.getTime() - checkedAt <= MAX_RETAINED_SOURCE_AGE_MS
    );
  });
}

function sourceJobs(
  jobs: readonly PublishedJob[],
  sourceId: string,
): PublishedJob[] {
  return jobs.filter((job) => job.sourceId === sourceId);
}

/**
 * Build one health row for every source represented by published inventory or
 * attempted in this refresh. An attempted source must remain observable even
 * when it publishes zero records.
 */
export function assembleSourceRuns(
  jobs: readonly PublishedJob[],
  previousRuns: readonly JobSourceRun[],
  attemptedRuns: ReadonlyMap<string, JobSourceRun>,
): JobSourceRun[] {
  const sourceIds = new Set(jobs.map((job) => job.sourceId));
  for (const sourceId of attemptedRuns.keys()) {
    sourceIds.add(sourceId);
  }
  const priorBySource = new Map(
    previousRuns.map((run) => [run.sourceId, run] as const),
  );

  return [...sourceIds].sort().map((sourceId): JobSourceRun => {
    const attempted = attemptedRuns.get(sourceId);
    if (attempted) {
      return attempted;
    }
    const prior = priorBySource.get(sourceId);
    const publishedJobs = sourceJobs(jobs, sourceId);
    const sourceJob = publishedJobs[0];
    return {
      sourceId,
      organization:
        prior?.organization ??
        sourceJob?.source.organization ??
        sourceJob?.employer ??
        "Unknown source",
      collector: prior?.collector ?? "unknown",
      status: "not-run",
      attemptedAt: null,
      lastSuccessfulAt: prior?.lastSuccessfulAt ?? sourceJob?.checkedAt ?? null,
      observed: prior?.observed ?? 0,
      published: publishedJobs.length,
      previous: publishedJobs.length,
      reason: null,
    };
  });
}

function suspiciousIncrease(previous: number, next: number): boolean {
  return previous > 0 && next > previous * 4 && next - previous > 100;
}

export function applyCollectedPartition(
  previousJobs: readonly PublishedJob[],
  partition: CollectedSourcePartition,
  now: Date,
): { jobs: PublishedJob[]; run: JobSourceRun } {
  const previous = sourceJobs(previousJobs, partition.sourceId);
  const safeJobs = dedupePublishedJobs(partition.jobs.filter(publishableJob));
  const complete = partition.status === "complete";
  const healthy =
    complete &&
    safeJobs.length > 0 &&
    (partition.allowLargeIncrease ||
      !suspiciousIncrease(previous.length, safeJobs.length));

  if (healthy) {
    return {
      jobs: safeJobs,
      run: {
        sourceId: partition.sourceId,
        organization: partition.organization,
        collector: partition.collector,
        status: "healthy",
        attemptedAt: partition.attemptedAt,
        lastSuccessfulAt: partition.attemptedAt,
        observed: partition.observed,
        published: safeJobs.length,
        previous: previous.length,
        reason: null,
      },
    };
  }

  const retained = retainablePreviousJobs(previous, now);
  const reason =
    partition.reason ??
    (partition.status !== "complete"
      ? `collector returned ${partition.status}`
      : safeJobs.length === 0
        ? "complete scan produced no publishable jobs"
        : "source count increased beyond the publication gate");
  return {
    jobs: retained,
    run: {
      sourceId: partition.sourceId,
      organization: partition.organization,
      collector: partition.collector,
      status: retained.length > 0 ? "retained" : "failed",
      attemptedAt: partition.attemptedAt,
      lastSuccessfulAt:
        retained.length > 0
          ? new Date(lastCheckedAt(retained) ?? now.getTime()).toISOString()
          : null,
      observed: partition.observed,
      published: retained.length,
      previous: previous.length,
      reason,
    },
  };
}

export function buildCoverage(
  jobs: readonly PublishedJob[],
  sourceRuns: readonly JobSourceRun[],
): JobsSnapshotCoverage {
  const sourceIds = new Set(jobs.map((job) => job.sourceId));
  for (const run of sourceRuns) {
    sourceIds.add(run.sourceId);
  }
  const retainedSourceIds = new Set(
    jobs
      .filter((job) => job.evidenceBasis === "retained-after-failure")
      .map((job) => job.sourceId),
  );
  const failedSourceIds = new Set(
    sourceRuns
      .filter((run) => run.status === "failed")
      .map((run) => run.sourceId),
  );
  return {
    activePostingCount: jobs.length,
    sourceReportedPostingCount: jobs.filter(
      (job) => job.evidenceBasis === "source-reported",
    ).length,
    checkedPostingCount: jobs.filter(
      (job) => job.evidenceBasis === "checked-at-source",
    ).length,
    retainedPostingCount: jobs.filter(
      (job) => job.evidenceBasis === "retained-after-failure",
    ).length,
    sourceCount: sourceIds.size,
    healthySourceCount:
      sourceIds.size - retainedSourceIds.size - failedSourceIds.size,
    retainedSourceCount: retainedSourceIds.size,
    failedSourceCount: failedSourceIds.size,
  };
}

export function validatePublishedSnapshot(
  snapshot: PublishedJobsSnapshot,
): string[] {
  const errors = validateSourceLedgerRuns(snapshot.sourceRuns);
  const schemaVersion: unknown = snapshot.schemaVersion;
  if (schemaVersion !== JOBS_SNAPSHOT_SCHEMA_VERSION) {
    errors.push(`unsupported schemaVersion ${String(schemaVersion)}`);
  }
  if (timestamp(snapshot.generatedAt) === null) {
    errors.push("generatedAt is not a valid timestamp");
  }
  const jobsWithoutEmployer = snapshot.jobs.filter(
    (job) => !job.employer?.trim(),
  );
  if (jobsWithoutEmployer.length > 0) {
    const noun = jobsWithoutEmployer.length === 1 ? "job" : "jobs";
    const verb = jobsWithoutEmployer.length === 1 ? "does" : "do";
    errors.push(
      `${jobsWithoutEmployer.length} ${noun} ${verb} not identify a hiring organization`,
    );
  }
  const invalidJobs = snapshot.jobs.filter((job) => !publishableJob(job));
  if (invalidJobs.length > 0) {
    errors.push(`${invalidJobs.length} jobs are not publishable`);
  }
  const deduped = dedupePublishedJobs(snapshot.jobs);
  if (deduped.length !== snapshot.jobs.length) {
    errors.push(
      `${snapshot.jobs.length - deduped.length} duplicate jobs remain in the snapshot`,
    );
  }
  const expectedCoverage = buildCoverage(snapshot.jobs, snapshot.sourceRuns);
  if (JSON.stringify(expectedCoverage) !== JSON.stringify(snapshot.coverage)) {
    errors.push("coverage does not match jobs and source runs");
  }
  return errors;
}

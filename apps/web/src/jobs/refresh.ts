import {
  isPostingActiveAtRead,
  MAX_JOB_EVIDENCE_AGE_MS,
} from "./activeEvidence";
import { isInCoverage } from "./jobScope";
import {
  JOBS_SNAPSHOT_SCHEMA_VERSION,
  type JobSourceRun,
  type JobsSnapshotCoverage,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "./schema";
import { FORTY_THREE_NORTH_SOURCE_ID } from "./sourceRegistry";
import { isEmployerOwnTier } from "./sourceTier";
import { canonicalListingKey } from "./urlIdentity";

import {
  type JobRemoval,
  type JobRemovalReason,
} from "@/jobs/history/jobChanges";
import type { CollectorFailure } from "@/lib/http/collectionFailure";
import { normalizeSafeUrl } from "@/lib/http/collectionUrl";
import { jobKey } from "@/publicData/jobIds";
import { validateSourceLedgerRuns } from "@/publicData/sourceLedger";
import { DAY_MS } from "@/time/duration";

export interface CollectedSourcePartition {
  failures?: readonly CollectorFailure[];
  sourceId: string;
  organization: string;
  collector: string;
  attemptedAt: string;
  status: "complete" | "partial" | "failed";
  jobs: PublishedJob[];
  observed: number;
  reason: string | null;
  /**
   * The source is the employer's own complete inventory, so a job missing
   * from a complete scan has closed. False for republishers and single pages.
   */
  authoritative: boolean;
  /** Ids of listed jobs whose detail page answered 404 or 410. */
  goneJobIds?: readonly string[];
  /** Each returned posting was read, but a sitemap omission cannot prove closure. */
  verifiedSitemap?: boolean;
  allowLargeIncrease?: boolean;
  /** A person reviewed a flagged drop (`--accept-drop`); publish it. */
  allowLargeDrop?: boolean;
  unparsedDeadlineCount?: number;
}

/** Removals that are evidence the posting closed. */
const DEAD_REMOVAL_REASONS: ReadonlySet<JobRemovalReason> = new Set([
  "absent-from-authoritative-source",
  "detail-gone",
  "deadline-passed",
  "evidence-too-old",
  "failed-liveness-check",
]);

export interface JobRemovalReport {
  byReason: Partial<Record<JobRemovalReason, number>>;
  jobs: JobRemoval[];
}

/** Why each removed job left, keyed by `jobKey`. */
export type JobRemovalReasons = Map<string, JobRemovalReason>;

/** Records the first reason found for each job; later stages never overwrite it. */
export function noteRemovals(
  reasons: JobRemovalReasons,
  jobs: readonly PublishedJob[],
  reason: JobRemovalReason,
): void {
  for (const job of jobs) {
    const key = jobKey(job);
    if (!reasons.has(key)) {
      reasons.set(key, reason);
    }
  }
}

function timestamp(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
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
  const leftTier = isEmployerOwnTier(left.sourceTier) ? 1 : 0;
  const rightTier = isEmployerOwnTier(right.sourceTier) ? 1 : 0;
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

/**
 * The public gate's coverage rule (`isInCoverage` in jobScope.ts), applied
 * before publication: a WNY posting, or a US-remote one at a WNY company.
 * The 43North board also lists portfolio roles in Pakistan, India, and
 * Canada (43 on 2026-10-16), which no public surface shows.
 */
export function lastCheckedAt(jobs: readonly PublishedJob[]): number | null {
  const values = jobs
    .map((job) => timestamp(job.checkedAt))
    .filter((value): value is number => value !== null);
  return values.length > 0 ? Math.max(...values) : null;
}

/**
 * Days a failing source's last good inventory stays published. A retained
 * job carries the check time of the source's last successful scan, so this
 * is days since that scan. West Herr observed 0 and kept publishing 42
 * postings (2026-10-16 audit); past this, they leave as "evidence-too-old".
 */
export const MAX_RETAINED_SOURCE_AGE_DAYS = 5;
const MAX_RETAINED_SOURCE_AGE_MS = MAX_RETAINED_SOURCE_AGE_DAYS * DAY_MS;

export function retainablePreviousJobs(
  jobs: readonly PublishedJob[],
  now: Date,
): PublishedJob[] {
  return jobs
    .filter((job) => {
      const checkedAt = timestamp(job.checkedAt);
      return (
        checkedAt !== null &&
        now.getTime() - checkedAt <= MAX_RETAINED_SOURCE_AGE_MS
      );
    })
    .map((job) => ({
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
      checkedAt !== null && now.getTime() - checkedAt <= MAX_JOB_EVIDENCE_AGE_MS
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

/**
 * Day-over-day shrink one source may show before a person has to look. On
 * 2026-10-17 a rule change cut the 43North board from 256 postings at 36
 * employers to 44 at 10 and published silently. Floors keep a small source's
 * ordinary churn (2 of 5 postings closing) from tripping the gate.
 */
export const SOURCE_DROP_LIMITS = {
  /** Largest share of postings one refresh may lose. */
  jobs: 0.15,
  /** Largest share of distinct employers one refresh may lose. */
  employers: 0.25,
  /** Sources with fewer previous postings are not checked for job loss. */
  minJobs: 20,
  /** Largest share of postings a source below `minJobs` may lose at once. */
  collapse: 0.7,
  /** Sources with fewer previous postings are not checked for a collapse. */
  minCollapseJobs: 5,
  /** Sources with fewer previous employers are not checked for employer loss. */
  minEmployers: 4,
} as const;

export const SUSPICIOUS_DROP_REASON = "suspicious drop";

function employerKey(job: PublishedJob): string {
  return (job.canonicalEmployer ?? job.employer ?? "").trim().toLowerCase();
}

/**
 * Why `next` looks like a broken scan or rule rather than real closings, or
 * null. Postings that closed on evidence (detail page gone, deadline passed)
 * leave `previous` first, so a real cleanup still publishes.
 */
export function suspiciousSourceDrop(
  previous: readonly PublishedJob[],
  next: readonly PublishedJob[],
): string | null {
  const reasons: string[] = [];
  const largest =
    previous.length >= SOURCE_DROP_LIMITS.minJobs
      ? SOURCE_DROP_LIMITS.jobs
      : previous.length >= SOURCE_DROP_LIMITS.minCollapseJobs
        ? SOURCE_DROP_LIMITS.collapse
        : null;
  if (
    largest !== null &&
    previous.length - next.length > previous.length * largest
  ) {
    reasons.push(`postings ${previous.length} to ${next.length}`);
  }
  const before = new Set(previous.map(employerKey)).size;
  const after = new Set(next.map(employerKey)).size;
  if (
    before >= SOURCE_DROP_LIMITS.minEmployers &&
    after < before * (1 - SOURCE_DROP_LIMITS.employers)
  ) {
    reasons.push(`employers ${before} to ${after}`);
  }
  return reasons.length > 0
    ? `${SUSPICIOUS_DROP_REASON} (${reasons.join(", ")}); kept the previous postings until a person reviews it and reruns with --accept-drop`
    : null;
}

/** Notes `jobs` as removed, as "deadline-passed" when that is also true. */
function noteClosed(
  reasons: JobRemovalReasons,
  jobs: readonly PublishedJob[],
  reason: JobRemovalReason,
  now: Date,
): void {
  noteRemovals(
    reasons,
    jobs.filter((job) => !isPostingActiveAtRead(job, now)),
    "deadline-passed",
  );
  noteRemovals(reasons, jobs, reason);
}

/**
 * Replaces a source's jobs after a healthy scan and otherwise retains its
 * recent inventory. A complete, empty scan of an authoritative source is
 * healthy: the employer has no openings. A job whose detail page is gone
 * leaves either way.
 */
export function applyCollectedPartition(
  previousJobs: readonly PublishedJob[],
  partition: CollectedSourcePartition,
  now: Date,
  /** The source's run in the previous snapshot, so a failure keeps its last success. */
  priorRun: Pick<JobSourceRun, "lastSuccessfulAt"> | null = null,
): {
  jobs: PublishedJob[];
  run: JobSourceRun;
  removals: JobRemovalReasons;
  requiresReview: boolean;
} {
  const previous = sourceJobs(previousJobs, partition.sourceId);
  const gone = new Set(partition.goneJobIds);
  const safeJobs = dedupePublishedJobs(
    partition.jobs.filter(publishableJob).filter(isInCoverage),
  );
  const complete = partition.status === "complete";
  const noOpenings = partition.authoritative && partition.observed === 0;
  const isGone = (job: PublishedJob) => job.id !== null && gone.has(job.id);
  const dropReason =
    complete && !partition.allowLargeDrop
      ? suspiciousSourceDrop(
          previous.filter(
            (job) => !isGone(job) && isPostingActiveAtRead(job, now),
          ),
          safeJobs,
        )
      : null;
  const healthy =
    complete &&
    (safeJobs.length > 0 || noOpenings) &&
    (partition.allowLargeIncrease ||
      !suspiciousIncrease(previous.length, safeJobs.length)) &&
    dropReason === null;
  const removals: JobRemovalReasons = new Map();
  noteClosed(removals, previous.filter(isGone), "detail-gone", now);
  const outside = (job: PublishedJob) => !isInCoverage(job);
  noteClosed(removals, previous.filter(outside), "outside-region", now);

  if (healthy) {
    const collected = new Set(safeJobs.map(jobIdentity));
    noteClosed(
      removals,
      previous.filter((job) => !collected.has(jobIdentity(job))),
      partition.authoritative
        ? "absent-from-authoritative-source"
        : "absent-from-listing",
      now,
    );
    return {
      removals,
      requiresReview: false,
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

  const listed = previous.filter((job) => !isGone(job) && !outside(job));
  const verified =
    partition.verifiedSitemap &&
    partition.status === "partial" &&
    (partition.allowLargeIncrease ||
      !suspiciousIncrease(previous.length, safeJobs.length))
      ? safeJobs.filter((job) => !isGone(job))
      : [];
  const refreshed = new Set(verified.map(jobKey));
  const missing = listed.filter((job) => !refreshed.has(jobKey(job)));
  // Age each omitted job independently. Today's successful details must never
  // extend the retention window of yesterday's missing postings.
  const retained = retainablePreviousJobs(missing, now);
  const kept = new Set(retained.map(jobKey));
  noteClosed(
    removals,
    missing.filter((job) => !kept.has(jobKey(job))),
    "evidence-too-old",
    now,
  );
  const published = verified.length
    ? dedupePublishedJobs([...verified, ...retained])
    : retained;
  const failure =
    dropReason ??
    partition.reason ??
    (partition.status !== "complete"
      ? `collector returned ${partition.status}`
      : safeJobs.length === 0
        ? "complete scan produced no publishable jobs"
        : "source count increased beyond the publication gate");
  const reason =
    missing.length > 0 && retained.length === 0
      ? `${failure}; dropped ${missing.length} retained postings: no successful scan in ${MAX_RETAINED_SOURCE_AGE_DAYS} days`
      : failure;
  return {
    requiresReview: dropReason !== null,
    removals,
    jobs: published,
    run: {
      sourceId: partition.sourceId,
      organization: partition.organization,
      collector: partition.collector,
      status: verified.length
        ? "partial"
        : retained.length > 0
          ? "retained"
          : "failed",
      attemptedAt: partition.attemptedAt,
      // A failed read is not evidence the source was never read: keep the
      // last success (M&T lost its date on 11/19 when its postings aged out).
      lastSuccessfulAt: lastSuccessAfterFailure(
        listed,
        retained,
        priorRun,
        now,
      ),
      observed: partition.observed,
      published: published.length,
      previous: previous.length,
      reason,
    },
  };
}

function lastSuccessAfterFailure(
  listed: readonly PublishedJob[],
  retained: readonly PublishedJob[],
  priorRun: Pick<JobSourceRun, "lastSuccessfulAt"> | null,
  now: Date,
): string | null {
  if (retained.length > 0) {
    return new Date(lastCheckedAt(retained) ?? now.getTime()).toISOString();
  }
  const listedAt = lastCheckedAt(listed);
  const priorAt = timestamp(priorRun?.lastSuccessfulAt ?? null);
  const latest = Math.max(listedAt ?? -Infinity, priorAt ?? -Infinity);
  return Number.isFinite(latest) ? new Date(latest).toISOString() : null;
}

/**
 * Every job in `previous` that `published` no longer has, with the reason a
 * refresh stage recorded for it, or "unexplained".
 */
export function summarizeRemovals(
  previous: readonly PublishedJob[],
  published: readonly PublishedJob[],
  reasons: ReadonlyMap<string, JobRemovalReason>,
): JobRemovalReport {
  const kept = new Set(published.map(jobKey));
  const jobs = previous
    .filter((job) => !kept.has(jobKey(job)))
    .map(
      (job): JobRemoval => ({
        id: jobKey(job),
        sourceId: job.sourceId,
        title: job.title,
        reason: reasons.get(jobKey(job)) ?? "unexplained",
        lastCheckedAt: job.checkedAt,
        deadline: job.facts.deadline?.value ?? job.deadline,
      }),
    );
  const byReason: JobRemovalReport["byReason"] = {};
  for (const job of jobs) {
    byReason[job.reason] = (byReason[job.reason] ?? 0) + 1;
  }
  return { byReason, jobs };
}

/**
 * Blocks publication when the snapshot shrank by more than 30% for reasons
 * nobody can name. Jobs removed on evidence that they closed leave the
 * baseline before the comparison, so a real cleanup still publishes.
 */
export function aggregateDropError(
  comparableBaseline: readonly PublishedJob[],
  published: readonly PublishedJob[],
  reasons: ReadonlyMap<string, JobRemovalReason>,
): string | null {
  const kept = new Set(published.map(jobKey));
  const closed = comparableBaseline.filter((job) => {
    const reason = reasons.get(jobKey(job));
    return (
      !kept.has(jobKey(job)) &&
      reason !== undefined &&
      DEAD_REMOVAL_REASONS.has(reason)
    );
  }).length;
  const expected = comparableBaseline.length - closed;
  return expected > 0 && published.length < Math.floor(expected * 0.7)
    ? "aggregate posting count fell by more than 30% without evidence the removed jobs closed"
    : null;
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
  const incomplete = sourceRuns.filter(
    (run) => run.status === "partial" && !retainedSourceIds.has(run.sourceId),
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
      sourceIds.size -
      retainedSourceIds.size -
      failedSourceIds.size -
      incomplete.length,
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

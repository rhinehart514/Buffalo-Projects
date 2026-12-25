import { isJobEvidenceCurrent, isPostingActiveAtRead } from "./activeEvidence";
import { isInCoverage } from "./jobScope";
import type { PublishedJob, PublishedJobsSnapshot } from "./publishedSnapshot";
import { isPublishableActive } from "./searchHelpers";

/**
 * The one publication gate for public job routes and derived collections.
 *
 * A job must have current source evidence, remain inside its published
 * deadline, and expose enough source identity for a person to continue at the
 * authoritative listing. Coverage (`isInCoverage`) keeps the corpus to WNY
 * openings plus US-remote openings at WNY companies.
 */
export function isPublicJobActive(
  job: PublishedJob,
  now: Date | string = new Date(),
): boolean {
  return isJobEvidenceCurrent(job.checkedAt, now) && isKnownPublicJob(job, now);
}

/** Names a role, who is hiring, and a link to it: the least a listing needs. */
export function identifiesOpening(job: {
  readonly title: string | null;
  readonly employer: string | null;
  readonly url: string | null;
  readonly applicationUrl: string | null;
  readonly source: {
    readonly organization: string | null;
    readonly sourceUrl: string | null;
  };
}): boolean {
  return Boolean(
    job.title?.trim() &&
    (job.employer ?? job.source.organization)?.trim() &&
    (job.applicationUrl ?? job.url ?? job.source.sourceUrl)?.trim(),
  );
}

/**
 * Admission checks that stay required when a known route is read after its
 * source evidence has aged out of the public window.
 */
export function isKnownPublicJob(
  job: PublishedJob,
  now: Date | string = new Date(),
): boolean {
  return (
    isPostingActiveAtRead(job, now) &&
    identifiesOpening(job) &&
    isInCoverage(job)
  );
}

export interface PublicJobsEvidenceStatus {
  readonly checkedAt: string | null;
  readonly status: "current" | "partial" | "expired" | "empty";
  readonly currentPostingCount: number;
  readonly expiredPostingCount: number;
  readonly healthySourceCount: number;
  readonly staleSourceCount: number;
}

export interface PublicJobsRead {
  readonly jobs: readonly PublishedJob[];
  readonly evidence: PublicJobsEvidenceStatus;
}

interface SnapshotReads {
  /** Jobs that pass every check that does not depend on the time. */
  readonly admitted: readonly PublishedJob[];
  last: PublicJobsRead | null;
}

const readsBySnapshot = new WeakMap<PublishedJobsSnapshot, SnapshotReads>();

function readsOf(snapshot: PublishedJobsSnapshot): SnapshotReads {
  let reads = readsBySnapshot.get(snapshot);
  if (!reads) {
    reads = {
      admitted: snapshot.jobs.filter(
        (job) => identifiesOpening(job) && isInCoverage(job),
      ),
      last: null,
    };
    readsBySnapshot.set(snapshot, reads);
  }
  return reads;
}

function sameRead(left: PublicJobsRead, right: PublicJobsRead): boolean {
  return (
    left.jobs.length === right.jobs.length &&
    left.jobs.every((job, index) => job === right.jobs[index]) &&
    left.evidence.checkedAt === right.evidence.checkedAt &&
    left.evidence.status === right.evidence.status &&
    left.evidence.expiredPostingCount === right.evidence.expiredPostingCount &&
    left.evidence.healthySourceCount === right.evidence.healthySourceCount &&
    left.evidence.staleSourceCount === right.evidence.staleSourceCount
  );
}

/**
 * The publishable jobs, plus the read-time evidence state surfaces need to
 * explain an aged or empty corpus.
 *
 * Deadlines and evidence age are checked against `now` on every call, so a
 * closed job is gone from the next read. While the answer is the same, the
 * same frozen object comes back, so whatever is built from the list can be
 * kept until the list itself changes and never needs a time limit.
 */
export function readPublicJobs(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublicJobsRead {
  const reads = readsOf(snapshot);
  const read = checkPublicJobs(now, snapshot, reads.admitted);
  if (reads.last && sameRead(reads.last, read)) {
    return reads.last;
  }
  reads.last = read;
  return read;
}

function checkPublicJobs(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
  admitted: readonly PublishedJob[],
): PublicJobsRead {
  const known = admitted.filter((job) => isPostingActiveAtRead(job, now));
  const jobs = known.filter((job) => isJobEvidenceCurrent(job.checkedAt, now));
  const expiredPostingCount = known.length - jobs.length;
  let checkedAt: string | null = null;
  for (const { checkedAt: value } of known) {
    if (
      !Number.isNaN(new Date(value).getTime()) &&
      (checkedAt === null || value.localeCompare(checkedAt) > 0)
    ) {
      checkedAt = value;
    }
  }
  const healthySourceCount = snapshot.sourceRuns.filter(
    (run) =>
      run.status === "healthy" &&
      isJobEvidenceCurrent(run.lastSuccessfulAt, now),
  ).length;
  const staleSourceCount = snapshot.sourceRuns.filter(
    (run) =>
      run.lastSuccessfulAt !== null &&
      !isJobEvidenceCurrent(run.lastSuccessfulAt, now),
  ).length;
  const status =
    jobs.length > 0
      ? expiredPostingCount > 0
        ? "partial"
        : "current"
      : expiredPostingCount > 0
        ? "expired"
        : "empty";
  return Object.freeze({
    jobs: Object.freeze(jobs),
    evidence: Object.freeze({
      checkedAt,
      status,
      currentPostingCount: jobs.length,
      expiredPostingCount,
      healthySourceCount,
      staleSourceCount,
    }),
  });
}

export function getPublicJobs(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): readonly PublishedJob[] {
  return readPublicJobs(now, snapshot).jobs;
}

/** Search keeps the existing agent admission contract until a public policy change is approved. */
export function readSearchJobs(
  now: Date,
  snapshot: PublishedJobsSnapshot,
  transport: "rest" | "mcp",
) {
  const publicRead = readPublicJobs(now, snapshot);
  const candidates = transport === "rest" ? publicRead.jobs : snapshot.jobs;
  return {
    jobs: candidates.filter((job) => isPublishableActive(job, now)),
    evidence: publicRead.evidence,
  };
}

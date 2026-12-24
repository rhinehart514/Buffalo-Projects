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
  readonly jobs: PublishedJob[];
  readonly evidence: PublicJobsEvidenceStatus;
}

/**
 * One pass over the snapshot: the publishable jobs, plus the read-time
 * evidence state surfaces need to explain an aged or empty corpus.
 */
export function readPublicJobs(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublicJobsRead {
  const known = snapshot.jobs.filter((job) => isKnownPublicJob(job, now));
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
  return {
    jobs,
    evidence: {
      checkedAt,
      status,
      currentPostingCount: jobs.length,
      expiredPostingCount,
      healthySourceCount,
      staleSourceCount,
    },
  };
}

export function getPublicJobs(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublishedJob[] {
  return readPublicJobs(now, snapshot).jobs;
}

/** Read-time evidence state for surfaces that must explain an expired corpus. */
export function getPublicJobsEvidenceStatus(
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublicJobsEvidenceStatus {
  return readPublicJobs(now, snapshot).evidence;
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

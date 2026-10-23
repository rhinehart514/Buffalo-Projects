import { z } from "zod";

import { diffRecords, type FieldChange } from "./diff";

import { isEmployerOptedOut } from "@/jobs/employerOptOuts";
import { jobDeadline } from "@/jobs/facts";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { PublishedJobsSnapshotSchema } from "@/jobs/schema";

/** A jobs snapshot as the change set reads it, without opted-out employers. */
export function parseJobsSnapshot(json: z.infer<ReturnType<typeof z.json>>): {
  generatedAt: string;
  jobs: PublishedJob[];
} {
  const snapshot = PublishedJobsSnapshotSchema.parse(json);
  return {
    generatedAt: snapshot.generatedAt,
    jobs: snapshot.jobs.filter((job) => !isEmployerOptedOut(job)),
  };
}

export type JobIdentity = Pick<PublishedJob, "id" | "sourceId" | "title">;

/** Just enough of any historical snapshot to replay the first-seen ledger. */
export const JobIdentitySnapshotSchema = z.object({
  generatedAt: z.iso.datetime(),
  jobs: z.array(
    z.object({
      id: z.string().nullable(),
      sourceId: z.string(),
      title: z.string().nullable(),
    }),
  ),
});

/** Matches the public read identity, so page links and ledger keys agree. */
export const jobKey = (job: JobIdentity) =>
  job.id ?? `${job.sourceId}:${job.title}`;

/**
 * Why a job left the published snapshot. The first five are evidence the
 * posting closed; a republisher dropping it ("absent-from-listing"), a merge
 * into the employer's copy, an opt-out or paused source, a posting placed
 * outside WNY, and "unexplained" are not.
 */
export const JobRemovalReasonSchema = z.enum([
  "absent-from-authoritative-source",
  "detail-gone",
  "deadline-passed",
  "evidence-too-old",
  "failed-liveness-check",
  "absent-from-listing",
  "merged-duplicate",
  "employer-opt-out",
  "source-paused",
  "outside-region",
  "unexplained",
]);
export type JobRemovalReason = z.infer<typeof JobRemovalReasonSchema>;

export const JobRemovalSchema = z.object({
  id: z.string(),
  sourceId: z.string(),
  title: z.string().nullable(),
  reason: JobRemovalReasonSchema,
  /** The last time a source confirmed the job; removal time minus this is the lag. */
  lastCheckedAt: z.string().nullable(),
  deadline: z.string().nullable(),
});
export type JobRemoval = z.infer<typeof JobRemovalSchema>;

export const JOB_FIELDS = {
  pay: (job: PublishedJob) =>
    job.compensation
      ? {
          original: job.compensation.original,
          min: job.compensation.min,
          max: job.compensation.max,
          period: job.compensation.period,
          currency: job.compensation.currency,
        }
      : null,
  freshness: (job: PublishedJob) => job.freshness,
  deadline: (job: PublishedJob) => jobDeadline(job),
};

export type JobFieldChange = FieldChange<typeof JOB_FIELDS>;

export type JobChangeKind =
  | "pay-changed"
  | "closed"
  | "reopened"
  | "deadline-changed";

export interface JobSummary {
  id: string;
  title: string | null;
  employer: string | null;
  sourceId: string;
  applicationUrl: string | null;
  pay: string | null;
}

export interface JobChangeSet {
  /** First appearance in any snapshot the first-seen ledger remembers. */
  added: JobSummary[];
  /** Back after the ledger saw it leave: a listing closed, then reposted. */
  reopened: JobSummary[];
  /**
   * A job leaves the snapshot when its source closes or stops listing it.
   * `reason` comes from the refresh that produced the newer snapshot, and is
   * null when no report for that refresh is available. The newer snapshot's
   * time minus `lastCheckedAt` is how long removal took after the last
   * confirmation.
   */
  removed: Array<{
    job: JobSummary;
    reason: JobRemovalReason | null;
    lastCheckedAt: string | null;
  }>;
  changed: Array<{
    job: JobSummary;
    kinds: JobChangeKind[];
    fields: JobFieldChange[];
  }>;
}

export function summarizeJob(job: PublishedJob): JobSummary {
  return {
    id: jobKey(job),
    title: job.title,
    employer: job.employer,
    sourceId: job.sourceId,
    applicationUrl: job.applicationUrl,
    pay: job.compensation?.original ?? null,
  };
}

function kindsFor(fields: readonly JobFieldChange[]): JobChangeKind[] {
  const kinds = new Set<JobChangeKind>();
  for (const change of fields) {
    if (change.field === "pay") {
      kinds.add("pay-changed");
    } else if (change.field === "deadline") {
      kinds.add("deadline-changed");
    } else if (change.after === "current") {
      kinds.add("reopened");
    } else if (change.after === "expired") {
      kinds.add("closed");
    }
  }
  return [...kinds];
}

export function diffJobs(
  before: readonly PublishedJob[],
  after: readonly PublishedJob[],
  previouslyRemoved: ReadonlySet<string> = new Set(),
  removalReasons: ReadonlyMap<string, JobRemovalReason> = new Map(),
): JobChangeSet {
  const diff = diffRecords({ before, after, key: jobKey, fields: JOB_FIELDS });
  const added = diff.added.map(summarizeJob);
  return {
    added: added.filter((job) => !previouslyRemoved.has(job.id)),
    reopened: added.filter((job) => previouslyRemoved.has(job.id)),
    removed: diff.removed.map((job) => ({
      job: summarizeJob(job),
      reason: removalReasons.get(jobKey(job)) ?? null,
      lastCheckedAt: job.checkedAt,
    })),
    changed: diff.changed.map((change) => ({
      job: summarizeJob(change.after),
      kinds: kindsFor(change.fields),
      fields: change.fields,
    })),
  };
}

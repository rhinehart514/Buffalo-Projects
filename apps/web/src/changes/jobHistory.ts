import { JobPaySchema } from "@buffalo/schema";
import { z } from "zod";

import { jobKey } from "./jobs";
import { mergeReissuedPostings } from "./reissuedPostings";

import { PUBLISHED_DECISIONS } from "@/jobs/decisionGates";
import { isEmployerOptedOut } from "@/jobs/employerOptOuts";
import { mayCarryEstimatedPay, samePay } from "@/jobs/estimatedPay";
import { sourceFieldPay } from "@/jobs/facts";
import { countsInWnyLaborMarket } from "@/jobs/jobScope";
import { CompensationSchema, OccupationSchema, UNSTATED } from "@/jobs/schema";

/**
 * Every posting any committed jobs snapshot has listed, with when it was
 * listed. Unlike the first-seen ledger it never forgets, so monthly trends can
 * be computed over the whole record. Timestamps are snapshot `generatedAt`
 * values, never wall-clock time, so replaying the same snapshots always
 * produces the same history.
 */
const IntervalSchema = z.object({
  listedAt: z.iso.datetime(),
  /** Null while the posting is listed. */
  removedAt: z.iso.datetime().nullable(),
});

const JobHistoryRecordSchema = z.object({
  sourceId: z.string(),
  employer: z.string().nullable(),
  /** The normalized employer name postings are grouped by. */
  canonicalEmployer: z.string().nullable(),
  title: z.string().nullable(),
  /**
   * Counted in WNY labor-market figures (`countsInWnyLaborMarket`): false for
   * US-remote openings at WNY companies, which are listed but reported apart.
   */
  regional: z.boolean(),
  sector: z.string(),
  workMode: z.string(),
  /** Jev's accepted classifications; null when unstated or never asked. */
  seniority: z.string().nullable(),
  degree: z.string().nullable(),
  /** Jev's O*NET-SOC pick; null when it chose none or never coded the posting. */
  occupation: OccupationSchema.nullable(),
  /** Disclosed pay only; null when the posting states none. */
  pay: JobPaySchema.nullable(),
  /** Listed spans, oldest first; a reposting opens another span. */
  intervals: z.array(IntervalSchema).min(1),
});

export const JobHistorySchema = z.object({
  /** The newest snapshot `generatedAt` folded into the history. */
  updatedAt: z.iso.datetime(),
  /** Every folded snapshot `generatedAt`, oldest first; gaps are missed runs. */
  snapshots: z.array(z.iso.datetime()),
  jobs: z.record(z.string(), JobHistoryRecordSchema),
});

export type JobHistoryRecord = z.infer<typeof JobHistoryRecordSchema>;
export type JobHistory = z.infer<typeof JobHistorySchema>;

const decision = z.object({ value: z.string() }).nullable();

/**
 * The fields the history reads, loose enough to parse every committed
 * snapshot version: facts arrived in version 2, classifications in 3, and
 * occupation codes after that.
 */
export const JobHistorySnapshotSchema = z.object({
  generatedAt: z.iso.datetime(),
  jobs: z.array(
    z.object({
      id: z.string().nullable(),
      sourceId: z.string(),
      title: z.string().nullable(),
      employer: z.string().nullable(),
      canonicalEmployer: z.string().nullable(),
      location: z.object({
        original: z.string().nullable(),
        display: z.string().nullable(),
        city: z.string().nullable(),
        region: z.string().nullable(),
        country: z.string().nullable().optional(),
      }),
      sector: z.string(),
      workMode: z.string(),
      compensation: z
        .object(
          CompensationSchema.pick({
            original: true,
            currency: true,
            min: true,
            max: true,
            period: true,
            provenance: true,
          }).shape,
        )
        .nullable(),
      facts: z
        .object({
          pay: z
            .object({ value: JobPaySchema, origin: z.string().optional() })
            .nullable(),
        })
        .optional(),
      classified: z
        .object({
          degree: decision,
          workMode: decision,
          seniority: decision,
          occupation: z
            .object({ value: OccupationSchema.nullable() })
            .nullable()
            .optional(),
        })
        .optional(),
    }),
  ),
});

export type JobHistorySnapshot = z.infer<typeof JobHistorySnapshotSchema>;
type ObservedJob = JobHistorySnapshot["jobs"][number];

function accepted(
  classification: { value: string } | null | undefined,
): string | null {
  return classification && classification.value !== UNSTATED
    ? classification.value
    : null;
}

/** What the history keeps about a posting, from its latest observation at `at`. */
type PublishedDecisions = Record<keyof typeof PUBLISHED_DECISIONS, boolean>;

function observe(
  job: ObservedJob,
  at: string,
  published: PublishedDecisions,
): Omit<JobHistoryRecord, "intervals"> {
  return {
    sourceId: job.sourceId,
    employer: job.employer,
    canonicalEmployer: job.canonicalEmployer,
    title: job.title,
    regional: countsInWnyLaborMarket(job),
    sector: job.sector,
    // Only decisions `PUBLISHED_DECISIONS` publishes enter the history.
    workMode:
      job.workMode === "unknown" && published.workMode
        ? (accepted(job.classified?.workMode) ?? job.workMode)
        : job.workMode,
    seniority: published.seniority ? accepted(job.classified?.seniority) : null,
    degree: published.degree ? accepted(job.classified?.degree) : null,
    occupation: job.classified?.occupation?.value ?? null,
    // Before facts existed, disclosed pay came only from the hiring system.
    // A 43North range read before the estimate fix may be Consider's guess.
    pay: mayCarryEstimatedPay(job.sourceId, at)
      ? null
      : job.facts
        ? !published.descriptionPay && job.facts.pay?.origin === "description"
          ? null
          : (job.facts.pay?.value ?? null)
        : (sourceFieldPay(job.compensation)?.value ?? null),
  };
}

/** The snapshot a record's attributes were last read from. */
function lastObservedAt(history: JobHistory, record: JobHistoryRecord): string {
  const removedAt = record.intervals.at(-1)?.removedAt ?? null;
  if (removedAt === null) {
    return history.updatedAt;
  }
  const removed = Date.parse(removedAt);
  return (
    history.snapshots
      .filter((snapshot) => Date.parse(snapshot) < removed)
      .at(-1) ?? record.intervals.at(-1)!.listedAt
  );
}

/**
 * A posting's pay as the fixed 43North collector (or any other source) read
 * it; null when the history's latest read may have been a Consider estimate.
 */
export function payReadAfterFix(
  history: JobHistory,
  key: string,
): JobHistoryRecord["pay"] {
  const record = history.jobs[key];
  if (
    !record ||
    mayCarryEstimatedPay(record.sourceId, lastObservedAt(history, record))
  ) {
    return null;
  }
  return record.pay;
}

/**
 * Applies corrections the history must always carry, whenever it was written:
 * opted-out employers are dropped, postings a board re-issued under a new ID
 * are merged back into one (`mergeReissuedPostings`), and pay read where it
 * may have been a Consider estimate is cleared. `verified` is a later history; a cleared pay
 * is kept when that history read the same range for the posting after the
 * fix. Frozen editions pass the current history here.
 */
export function correctJobHistory(
  history: JobHistory,
  verified: JobHistory | null = null,
): JobHistory {
  const jobs: Record<string, JobHistoryRecord> = {};
  for (const [key, record] of Object.entries(history.jobs)) {
    if (isEmployerOptedOut(record)) {
      continue;
    }
    if (
      record.pay === null ||
      !mayCarryEstimatedPay(record.sourceId, lastObservedAt(history, record))
    ) {
      jobs[key] = record;
      continue;
    }
    const confirmed =
      verified !== null && samePay(payReadAfterFix(verified, key), record.pay);
    jobs[key] = confirmed ? record : { ...record, pay: null };
  }
  return mergeReissuedPostings({ ...history, jobs });
}

/**
 * The history as readers see it: an employer opted out since the last
 * refresh leaves at once, as on the published snapshot, and a decision
 * `PUBLISHED_DECISIONS` holds back is not shown. Re-issued postings merge.
 */
export function publishedJobHistory(
  history: JobHistory,
  published: PublishedDecisions = PUBLISHED_DECISIONS,
): JobHistory {
  const jobs: Record<string, JobHistoryRecord> = {};
  for (const [key, record] of Object.entries(history.jobs)) {
    if (isEmployerOptedOut(record)) {
      continue;
    }
    jobs[key] = {
      ...record,
      seniority: published.seniority ? record.seniority : null,
      degree: published.degree ? record.degree : null,
    };
  }
  return mergeReissuedPostings({ ...history, jobs });
}

export const EMPTY_JOB_HISTORY: JobHistory = {
  updatedAt: new Date(0).toISOString(),
  snapshots: [],
  jobs: {},
};

/**
 * Folds one snapshot into the history. A listed posting opens a span unless
 * one is open; an open span whose posting is gone closes at this snapshot.
 * Attributes follow the latest observation. A snapshot older than the history
 * is ignored and one at the same time only refreshes the attributes of
 * postings already recorded, so replaying a step twice changes nothing.
 */
export function advanceJobHistory(
  history: JobHistory,
  snapshot: JobHistorySnapshot,
  published: PublishedDecisions = PUBLISHED_DECISIONS,
): JobHistory {
  const at = snapshot.generatedAt;
  const delta = Date.parse(at) - Date.parse(history.updatedAt);
  if (history.snapshots.length > 0 && delta < 0) {
    return history;
  }
  const moves = history.snapshots.length === 0 || delta > 0;
  const next = new Map(Object.entries(history.jobs));
  const listed = new Set<string>();
  for (const job of snapshot.jobs) {
    if (isEmployerOptedOut(job)) {
      continue;
    }
    const key = jobKey(job);
    if (listed.has(key)) {
      throw new Error(`duplicate key "${key}" in jobs snapshot ${at}`);
    }
    listed.add(key);
    const intervals = next.get(key)?.intervals ?? [];
    if (moves) {
      const open = intervals.at(-1)?.removedAt === null;
      next.set(key, {
        ...observe(job, at, published),
        intervals: open
          ? intervals
          : [...intervals, { listedAt: at, removedAt: null }],
      });
    } else if (intervals.length > 0) {
      next.set(key, { ...observe(job, at, published), intervals });
    }
  }
  if (moves) {
    for (const [key, record] of next) {
      const last = record.intervals.at(-1);
      if (!listed.has(key) && last?.removedAt === null) {
        next.set(key, {
          ...record,
          intervals: [
            ...record.intervals.slice(0, -1),
            { listedAt: last.listedAt, removedAt: at },
          ],
        });
      }
    }
  }
  return correctJobHistory({
    updatedAt: moves ? at : history.updatedAt,
    snapshots: moves ? [...history.snapshots, at] : history.snapshots,
    jobs: Object.fromEntries(
      [...next].sort(([left], [right]) =>
        left < right ? -1 : left > right ? 1 : 0,
      ),
    ),
  });
}

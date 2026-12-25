import "server-only";

import type { MissingListing } from "./missing";

import {
  hasUnparsedDeadline,
  isPostingActiveAtRead,
} from "@/jobs/activeEvidence";
import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";
import { jobHistory } from "@/jobs/history/jobHistoryLedger";
import { parseJobSlug, readableJobSlug } from "@/jobs/jobSlugs";
import { findClosedJob, type JobsSnapshot } from "@/jobs/organizationRecord";
import { jobSlug } from "@/jobs/publicPresentation";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { isKnownPublicJob } from "@/jobs/read";
import type { JobSourceRun } from "@/jobs/schema";
import { jobSourcePolicy } from "@/jobs/sourceRegistry";
import { jobKey } from "@/publicData/jobIds";
import { DAY_MS } from "@/time/duration";

/*
 * Whether a posting that left the jobs record closed, or only its source
 * stopped answering. The record keeps when each posting left, never why, and
 * a source we can't read for five days drops its postings the same way a
 * closing does. So does a board that only republishes an employer's jobs, and
 * a job placed outside Western New York. What the record does hold tells them
 * apart: whether the source is the employer's own full list, how its last read
 * went, and whether it still listed anything else when the posting left.
 */

/** A snapshot reaches the site some time after it was read. */
const DEPLOY_SLACK_MS = 2 * DAY_MS;

type Span = JobHistoryRecord["intervals"][number];

interface HistoryIndex {
  readonly bySource: ReadonlyMap<string, readonly JobHistoryRecord[]>;
  /** By the readable part of a job's address, which its hash is not in. */
  readonly byReadable: ReadonlyMap<string, readonly JobHistoryRecord[]>;
}
const indexes = new WeakMap<JobHistory, HistoryIndex>();

const readableOf = (record: JobHistoryRecord) =>
  readableJobSlug(record.employer ?? "buffalo", record.title ?? "opening");

function grouped(
  records: readonly JobHistoryRecord[],
  keyOf: (record: JobHistoryRecord) => string,
): Map<string, JobHistoryRecord[]> {
  const groups = new Map<string, JobHistoryRecord[]>();
  for (const record of records) {
    const key = keyOf(record);
    const group = groups.get(key);
    if (group) {
      group.push(record);
    } else {
      groups.set(key, [record]);
    }
  }
  return groups;
}

function indexOf(history: JobHistory): HistoryIndex {
  const held = indexes.get(history);
  if (held) {
    return held;
  }
  const records = Object.values(history.jobs);
  const index = {
    bySource: grouped(records, (record) => record.sourceId),
    byReadable: grouped(records, readableOf),
  };
  indexes.set(history, index);
  return index;
}

const addresses = new WeakMap<
  PublishedJobsSnapshot,
  ReadonlyMap<string, PublishedJob>
>();

/**
 * The posting an address names, still in the snapshot whether or not the site
 * offers it. The hash is its identity, so an address kept before its employer
 * reworded the title still finds it.
 */
export function jobAtAddress(
  slug: string,
  snapshot: PublishedJobsSnapshot,
): PublishedJob | null {
  let byHash = addresses.get(snapshot);
  if (!byHash) {
    byHash = new Map(
      snapshot.jobs.flatMap((job) => {
        const hash = parseJobSlug(jobSlug(job))?.hash;
        return hash ? [[hash, job] as const] : [];
      }),
    );
    addresses.set(snapshot, byHash);
  }
  return byHash.get(parseJobSlug(slug)?.hash ?? "") ?? null;
}

const listedThrough = (record: JobHistoryRecord, at: string) =>
  record.intervals.some(
    (span) =>
      span.listedAt <= at && (span.removedAt === null || span.removedAt > at),
  );

/**
 * Whether a source was answering when `at` was recorded: an outage takes
 * everything it listed down at once, so something it still listed shows a read.
 */
const sourceAnswered = (history: JobHistory, sourceId: string, at: string) =>
  (indexOf(history).bySource.get(sourceId) ?? []).some((record) =>
    listedThrough(record, at),
  );

/**
 * Whether a posting missing from this source has closed. Only the employer's
 * own full list shows that; a board republishing it can drop it any day.
 */
const listsEveryOpening = (sourceId: string) =>
  jobSourcePolicy(sourceId)?.authoritative === true;

/**
 * Whether a source's last read shows a posting we don't hold isn't on it: a
 * complete read ("partial" and "retained" aren't) of the employer's own list,
 * with nothing on it that we left out. Where something was, such as a job
 * outside Western New York, the missing posting may be that one.
 */
const showsAbsence = (run: JobSourceRun) =>
  run.status === "healthy" &&
  listsEveryOpening(run.sourceId) &&
  run.observed <= run.published;

/** One posting that left the record. */
function leftRecord(
  record: JobHistoryRecord,
  removedAt: string,
  history: JobHistory,
  snapshot: PublishedJobsSnapshot,
): MissingListing {
  const run = snapshot.sourceRuns.find(
    (each) => each.sourceId === record.sourceId,
  );
  const readAt = run?.lastSuccessfulAt ?? null;
  // Another source listing the same role: this copy may have been merged into
  // it, and the role is still open.
  const elsewhere = (
    indexOf(history).byReadable.get(readableOf(record)) ?? []
  ).some(
    (other) =>
      other.sourceId !== record.sourceId && listedThrough(other, removedAt),
  );
  if (
    run &&
    showsAbsence(run) &&
    readAt !== null &&
    readAt >= removedAt &&
    !elsewhere
  ) {
    return {
      state: "closed",
      at: sourceAnswered(history, record.sourceId, removedAt)
        ? removedAt
        : null,
    };
  }
  // A partial read's time is not this posting's.
  return {
    state: "unchecked",
    seenAt:
      run?.status !== "partial" && readAt !== null && readAt < removedAt
        ? readAt
        : null,
  };
}

/** A posting still in the snapshot that the site no longer offers. */
function withheld(job: PublishedJob, now: Date): MissingListing {
  return job.freshness === "current" &&
    !isPostingActiveAtRead(job, now) &&
    !hasUnparsedDeadline(job.deadline) &&
    !hasUnparsedDeadline(job.facts?.deadline?.value)
    ? { state: "closed", at: null }
    : {
        state: "unchecked",
        seenAt: isKnownPublicJob(job, now) ? job.checkedAt : null,
      };
}

/**
 * What we can say of postings the site no longer lists, named by their ids or
 * by the address of one. Closed only when every posting it could be closed.
 */
export function jobStanding(
  posting: {
    readonly slug: string | null;
    readonly ids?: readonly string[] | undefined;
  },
  keptAt: Date,
  now: Date,
  snapshot: JobsSnapshot,
): MissingListing {
  const { slug, ids } = posting;
  const closed = slug ? findClosedJob(slug, snapshot) : null;
  if (closed) {
    return { state: "closed", at: new Date(closed.closedAt).toISOString() };
  }
  const wanted = new Set(ids);
  const atAddress = slug && !ids?.length ? jobAtAddress(slug, snapshot) : null;
  const inSnapshot = ids?.length
    ? snapshot.jobs.filter((job) => wanted.has(jobKey(job)))
    : atAddress
      ? [atAddress]
      : [];
  const found = new Set(inSnapshot.map(jobKey));
  const history = jobHistory();
  const since = new Date(keptAt.getTime() - DEPLOY_SLACK_MS).toISOString();
  const gone = ids?.length
    ? ids.filter((id) => !found.has(id)).map((id) => history.jobs[id])
    : found.size
      ? []
      : // An address doesn't hold the posting's id, only its employer and title:
        // whichever of those were listed when it was kept.
        (
          indexOf(history).byReadable.get(
            parseJobSlug(slug ?? "")?.readable ?? "",
          ) ?? []
        ).filter((record) => {
          const left = record.intervals.at(-1)?.removedAt ?? null;
          return left === null || left >= since;
        });
  const standings = [
    ...inSnapshot.map((job) => withheld(job, now)),
    ...gone.map((record): MissingListing => {
      const removedAt = record?.intervals.at(-1)?.removedAt ?? null;
      return record && removedAt
        ? leftRecord(record, removedAt, history, snapshot)
        : { state: "unchecked", seenAt: null };
    }),
  ];
  const [only] = standings;
  if (only && standings.length === 1) {
    return only;
  }
  return standings.length && standings.every(({ state }) => state === "closed")
    ? { state: "closed", at: null }
    : { state: "unchecked", seenAt: null };
}

/**
 * When a posting was listed, oldest first. A gap that doesn't show it closed,
 * at a board that only republishes it or a source that wasn't answering, is no
 * gap: coming back after one is not a repost.
 */
export function jobSpans(id: string): readonly Span[] {
  const history = jobHistory();
  const record = history.jobs[id];
  if (!record) {
    return [];
  }
  const spans: Span[] = [];
  for (const span of record.intervals) {
    const last = spans.at(-1);
    if (
      last?.removedAt &&
      !(
        listsEveryOpening(record.sourceId) &&
        sourceAnswered(history, record.sourceId, last.removedAt)
      )
    ) {
      spans[spans.length - 1] = { ...last, removedAt: span.removedAt };
    } else {
      spans.push(span);
    }
  }
  return spans;
}

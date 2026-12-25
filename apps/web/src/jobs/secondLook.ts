/**
 * A second look at a suspicious drop, before anyone is asked to look. The
 * refresh holds a source that suddenly lists far fewer jobs; this asks each
 * missing posting's own page whether it is gone. Only a page that says so
 * counts: 404, 410, a closed notice, or the source marking it closed. A page
 * that cannot be read is never evidence a job closed, and neither is a
 * redirect, which a moved site answers for every old address.
 *
 * On a clear, the confirmed closings are handed back as gone jobs and the
 * refresh's own guard judges what is left. The hold clears only when the read was complete,
 * at least `GONE_SHARE_TO_CLEAR` of the pages checked are gone, a second
 * read of the listing agrees, and the unexplained rest is within the guard.
 */
import { seededRandom } from "./accuracy/sample";
import { type SourceObservation } from "./accuracy/sourceRead";
import { isPostingActiveAtRead } from "./activeEvidence";
import {
  jobIdentity,
  listableJobs,
  suspiciousSourceDrop,
  type CollectedSourcePartition,
} from "./refresh";
import type { PublishedJob } from "./schema";

/**
 * Four in five: a read that drops more live postings than that is broken,
 * not a busy week of closings.
 */
export const GONE_SHARE_TO_CLEAR = 0.8;
/** Missing postings checked per source; a larger drop is sampled. */
export const MAX_PAGES_CHECKED = 120;
/** A sample has to be nearly all gone before the unread rest is taken on it. */
const SAMPLED_GONE_SHARE_TO_CLEAR = 0.95;
/** No more pages are asked after this long (a slow site, a crawl delay). */
const TIME_LIMIT_MS = 6 * 60 * 1000;

const GONE_EVIDENCE = new Set([
  "http-404",
  "http-410",
  "closed-notice",
  "source-marked-closed",
]);

export type ReadPosting = (job: {
  url: string | null;
  applicationUrl: string | null;
}) => Promise<SourceObservation>;

export interface SecondLook {
  sourceId: string;
  cleared: boolean;
  /** Why, in plain words. */
  reason: string;
  missing: number;
  checked: number;
  gone: number;
  stillOpen: number;
  unreadable: number;
  /** The pages that said so, for a person who wants to see. */
  evidence: { jobId: string; url: string | null; said: string }[];
}

function without(
  jobs: readonly PublishedJob[],
  kept: readonly PublishedJob[],
): PublishedJob[] {
  const listed = new Set(kept.map(jobIdentity));
  return jobs.filter((job) => !listed.has(jobIdentity(job)));
}

/**
 * Looks again when `partition` would be held. Returns null when it would not
 * be. A cleared partition carries the confirmed closings and everything either
 * read listed; a held one comes back as it was.
 */
export async function secondLook(
  previousJobs: readonly PublishedJob[],
  partition: CollectedSourcePartition,
  options: {
    now: Date;
    readPosting: ReadPosting;
    reread: () => Promise<CollectedSourcePartition>;
    clock?: () => number;
  },
): Promise<{
  partition: CollectedSourcePartition;
  look: SecondLook;
} | null> {
  if (
    partition.status !== "complete" ||
    !partition.authoritative ||
    partition.allowLargeDrop
  ) {
    return null;
  }
  const alreadyGone = new Set(partition.goneJobIds);
  const previous = previousJobs.filter(
    (job) =>
      job.sourceId === partition.sourceId &&
      !(job.id !== null && alreadyGone.has(job.id)) &&
      isPostingActiveAtRead(job, options.now),
  );
  const next = listableJobs(partition.jobs);
  if (suspiciousSourceDrop(previous, next) === null) {
    return null;
  }
  const missing = without(previous, next);
  const random = seededRandom(`${partition.sourceId}:${partition.attemptedAt}`);
  const order = missing
    .map((job) => ({ job, at: random() }))
    .sort((left, right) => left.at - right.at)
    .map(({ job }) => job)
    .slice(0, MAX_PAGES_CHECKED);

  const look: SecondLook = {
    sourceId: partition.sourceId,
    cleared: false,
    reason: "",
    missing: missing.length,
    checked: 0,
    gone: 0,
    stillOpen: 0,
    unreadable: 0,
    evidence: [],
  };
  const gone: PublishedJob[] = [];
  const clock = options.clock ?? Date.now;
  const deadline = clock() + TIME_LIMIT_MS;
  for (const job of order) {
    if (clock() > deadline) {
      break;
    }
    // The posting's page at the source, not the apply form behind it.
    const url = job.url ?? job.applicationUrl;
    let seen: SourceObservation;
    try {
      seen = await options.readPosting({ url, applicationUrl: url });
    } catch {
      look.checked += 1;
      look.unreadable += 1;
      continue;
    }
    look.checked += 1;
    if (seen.kind === "closed" && GONE_EVIDENCE.has(seen.evidence)) {
      look.gone += 1;
      gone.push(job);
      look.evidence.push({
        jobId: job.id ?? "",
        url,
        said: `${seen.evidence}: ${seen.detail}`,
      });
    } else if (seen.kind === "posting") {
      look.stillOpen += 1;
    } else {
      look.unreadable += 1;
    }
  }

  let updated: CollectedSourcePartition = {
    ...partition,
    goneJobIds: [
      ...alreadyGone,
      ...gone.flatMap((job) => (job.id === null ? [] : [job.id])),
    ],
  };
  const share = look.checked === 0 ? 0 : look.gone / look.checked;
  const sampled = look.checked < look.missing;
  const needed = sampled ? SAMPLED_GONE_SHARE_TO_CLEAR : GONE_SHARE_TO_CLEAR;
  const counted = `${look.gone} of ${look.checked} missing postings checked are gone, ${look.stillOpen} still open, ${look.unreadable} unreadable (${look.missing} missing).`;
  const held = (why: string) => {
    look.reason = `Still held: ${why} ${counted}`;
    // Unchanged: a half-explained drop must not slip under the guard.
    return { partition, look };
  };
  if (look.checked < Math.min(look.missing, 40) || share < needed) {
    return held("too few of the missing postings say they closed.");
  }
  // The guard on its own, with the closings taken out.
  const remaining = without(previous, gone);
  if (!sampled && suspiciousSourceDrop(remaining, next) !== null) {
    return held("too many are missing without a page saying why.");
  }
  const again = await options.reread();
  if (again.status !== "complete") {
    return held("the second read of the listing was not complete.");
  }
  const both = listableJobs([...partition.jobs, ...again.jobs]);
  updated = {
    ...updated,
    jobs: both,
    observed: Math.max(partition.observed, again.observed),
  };
  if (without(gone, both).length < gone.length) {
    return held("the second read listed a posting whose page says it is gone.");
  }
  // Sampled: the unread rest is taken on the sample, so the guard is waived.
  updated = { ...updated, allowLargeDrop: sampled };
  look.cleared = true;
  look.reason = `Cleared: ${counted}`;
  return { partition: updated, look };
}

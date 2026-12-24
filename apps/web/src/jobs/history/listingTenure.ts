import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import { jobTrends } from "./jobTrends";
import { sourceFirstCollected } from "./listedSpans";

import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/**
 * The fewest closed postings a median days listed is shown for. Below ten,
 * one or two odd postings (a source outage, a same-week repost) set the
 * figure; at ten the median sits between the fifth and sixth postings, so it
 * takes several to move it. Every page uses the same floor so no employer is
 * judged on a smaller sample than another.
 */
export const MIN_DAYS_LISTED_SAMPLE = 10;

export interface DaysListed {
  /** Median whole days from first to last sighting. */
  days: number;
  /** Closed postings the median is taken over. */
  postings: number;
  /** The Buffalo date the history starts on. */
  since: string;
}

/**
 * How long postings matching `where` stayed listed: the median days from the
 * snapshot that first listed each one to the snapshot that stopped listing
 * it, over every posting that came down since the history began. Postings
 * still listed are left out, and so are postings already listed when their
 * source was first collected, because their real start is unknown. Null
 * below `MIN_DAYS_LISTED_SAMPLE`.
 */
export function medianDaysListed(
  history: JobHistory,
  where: (record: JobHistoryRecord) => boolean,
): DaysListed | null {
  const first = history.snapshots[0];
  if (!first) {
    return null;
  }
  const since = todayIso(new Date(first));
  const { medianDaysOpen } = jobTrends(
    history,
    { from: since, to: todayIso(new Date(history.updatedAt)) },
    where,
  );
  return medianDaysOpen.days !== null &&
    medianDaysOpen.postings >= MIN_DAYS_LISTED_SAMPLE
    ? {
        days: Math.round(medianDaysOpen.days),
        postings: medianDaysOpen.postings,
        since,
      }
    : null;
}

/**
 * When a posting was already listed the first time Buffalo Projects read its
 * source, that first read: the posting may have been up long before it. Null
 * when the posting appeared after its source was first collected, or when
 * the history does not hold it.
 */
export function listedAtSourceStart(
  history: JobHistory,
  key: string,
): string | null {
  const record = history.jobs[key];
  const listed = record?.intervals[0]?.listedAt;
  if (!record || !listed) {
    return null;
  }
  return sourceFirstCollected(history).get(record.sourceId) === listed
    ? listed
    : null;
}

/** Whole Buffalo calendar days from `from` to `today` (YYYY-MM-DD), never negative. */
export function buffaloDaysSince(from: string, today: string): number {
  const days =
    (Date.parse(`${today}T00:00:00Z`) -
      Date.parse(`${todayIso(new Date(from))}T00:00:00Z`)) /
    DAY_MS;
  return Math.max(0, Math.round(days));
}

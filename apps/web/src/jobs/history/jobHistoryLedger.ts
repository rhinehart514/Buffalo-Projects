import "server-only";

import { type JobIdentity } from "./jobChanges";
import {
  JobHistorySchema,
  type JobHistory,
  type JobHistoryRecord,
} from "./jobHistory";
import {
  listedAtSourceStart,
  medianDaysListed,
  type DaysListed,
} from "./listingTenure";
import { mergeReissuedPostings } from "./reissuedPostings";

import { readBundledSnapshot } from "@/data/bundledSnapshots";
import { collectionSlug } from "@/jobs/publicPresentation";
import { jobKey } from "@/publicData/jobIds";
import { DAY_MS } from "@/time/duration";

let parsed: JobHistory | null = null;

/**
 * The committed job history, parsed on first use, with re-issued postings
 * merged. Server-only: it is large.
 */
export function jobHistory(): JobHistory {
  parsed ??= mergeReissuedPostings(
    readBundledSnapshot("jobHistory", JobHistorySchema),
  );
  return parsed;
}

/**
 * Median days listed for the employer behind `/jobs/employer/<slug>`, matched
 * the way that page groups openings: Western New York postings whose employer
 * name has the same slug. Null below the minimum sample.
 */
export function employerDaysListed(slug: string): DaysListed | null {
  return medianDaysListed(
    jobHistory(),
    (record) =>
      record.regional &&
      record.employer !== null &&
      collectionSlug(record.employer) === slug,
  );
}

/**
 * Median days listed for the role behind `/jobs/role/<slug>`: Western New
 * York postings Jev coded to the same O*NET-SOC occupation. Null below the
 * minimum sample.
 */
export function roleDaysListed(onetCode: string): DaysListed | null {
  return medianDaysListed(
    jobHistory(),
    (record) => record.regional && record.occupation?.code === onetCode,
  );
}

/**
 * Median days listed across every O*NET-SOC occupation `matches` accepts, for
 * figures kept per SOC occupation rather than per role page. Western New York
 * postings only. Null below the minimum sample.
 */
export function occupationDaysListed(
  matches: (onetCode: string) => boolean,
): DaysListed | null {
  return medianDaysListed(
    jobHistory(),
    (record) =>
      record.regional &&
      record.occupation !== null &&
      matches(record.occupation.code),
  );
}

/** See `listedAtSourceStart`, for a published job. */
export function jobListedAtSourceStart(job: JobIdentity): string | null {
  return listedAtSourceStart(jobHistory(), jobKey(job));
}

const HOLD_INDEX_DAYS = 14;
let recentPeaks: Map<string, number> | null = null;

/**
 * The most openings an employer or field page showed at any refresh in the
 * two weeks before `history` was last updated, keyed `employer:<slug>` or
 * `sector:<slug>`.
 */
export function recentPeakOpenings(history: {
  readonly updatedAt: string;
  readonly snapshots: readonly string[];
  readonly jobs: Readonly<
    Record<string, Pick<JobHistoryRecord, "employer" | "sector" | "intervals">>
  >;
}): Map<string, number> {
  const since = new Date(
    Date.parse(history.updatedAt) - HOLD_INDEX_DAYS * DAY_MS,
  ).toISOString();
  const snapshots = history.snapshots.filter((at) => at >= since);
  const counts = new Map<string, number[]>();
  const add = (key: string, index: number) => {
    const row = counts.get(key) ?? new Array<number>(snapshots.length).fill(0);
    row[index] = (row[index] ?? 0) + 1;
    counts.set(key, row);
  };
  for (const record of Object.values(history.jobs)) {
    snapshots.forEach((at, index) => {
      const open = record.intervals.some(
        (span) =>
          span.listedAt <= at &&
          (span.removedAt === null || span.removedAt > at),
      );
      if (!open) {
        return;
      }
      if (record.employer) {
        add(`employer:${collectionSlug(record.employer)}`, index);
      }
      add(`sector:${collectionSlug(record.sector)}`, index);
    });
  }
  return new Map([...counts].map(([key, row]) => [key, Math.max(...row)]));
}

/**
 * Whether an employer or field page keeps its place in search while it dips
 * below the indexing minimum. A page that flips to noindex when one opening
 * closes, then back when one opens, teaches Google not to bother. It holds
 * while it still lists an opening and reached the minimum in the last two
 * weeks. Town and role pages hold only at the minimum.
 */
export function collectionHoldsIndex(
  kind: "employer" | "location" | "role" | "sector",
  slug: string,
  currentJobs: number,
  minimum: number,
): boolean {
  if (currentJobs >= minimum) {
    return true;
  }
  // The history records employer and field, not town or role page slugs.
  if (currentJobs < 1 || (kind !== "employer" && kind !== "sector")) {
    return false;
  }
  recentPeaks ??= recentPeakOpenings(jobHistory());
  return (recentPeaks.get(`${kind}:${slug}`) ?? 0) >= minimum;
}

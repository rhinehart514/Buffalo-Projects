import { canonicalTitle } from "@/jobs/normalize";

/**
 * Some job boards hand an open posting a new ID without changing it. UB's
 * portal did so for every posting on 2026-10-08 and again on 2026-10-16: the
 * page at the new URL carries the same posting number and posted date. The
 * history keys postings by ID, so each re-issue reads as every posting closing
 * and a new one opening in the same snapshot, which inflates openings and
 * cuts days listed short.
 *
 * A posting that stops being listed in the same snapshot that a posting with
 * the same source and title is first listed is taken to be the same posting
 * under a new ID. The pair is merged under the new key: the old spans carry
 * over and the old span stays open into the new one. When several postings
 * share a title, they pair in key order; which pairs with which changes no
 * count, only which key holds each span.
 */
export function mergeReissuedPostings<
  History extends { jobs: Record<string, ReissuableRecord> },
>(history: History): History {
  const groupOf = (record: ReissuableRecord) => {
    const title = canonicalTitle(record.title);
    return title === null ? null : `${record.sourceId}\u0000${title}`;
  };

  /** Postings whose last span closes at a time, by group and time. */
  const closing = new Map<string, string[]>();
  /** Postings whose first span opens at a time, by group and time. */
  const opening = new Map<string, string[]>();
  for (const [key, record] of Object.entries(history.jobs)) {
    const group = groupOf(record);
    if (group === null) {
      continue;
    }
    const removedAt = record.intervals.at(-1)?.removedAt;
    if (removedAt) {
      push(closing, `${group}\u0000${removedAt}`, key);
    }
    const listedAt = record.intervals[0]!.listedAt;
    push(opening, `${group}\u0000${listedAt}`, key);
  }

  const jobs = { ...history.jobs };
  // Oldest re-issue first, so a posting re-issued twice carries every span.
  const order = [...opening.keys()].sort((left, right) =>
    timeOf(left).localeCompare(timeOf(right)),
  );
  for (const slot of order) {
    const closed = [...(closing.get(slot) ?? [])].sort();
    const opened = [...opening.get(slot)!].sort();
    closed.forEach((oldKey, index) => {
      const newKey = opened[index];
      const previous = jobs[oldKey];
      const next = newKey === undefined ? undefined : jobs[newKey];
      if (!previous || !next || oldKey === newKey) {
        return;
      }
      const [first, ...rest] = next.intervals;
      jobs[newKey!] = {
        ...next,
        intervals: [
          ...previous.intervals.slice(0, -1),
          {
            listedAt: previous.intervals.at(-1)!.listedAt,
            removedAt: first!.removedAt,
          },
          ...rest,
        ],
      };
      delete jobs[oldKey];
    });
  }
  return { ...history, jobs };
}

/**
 * The fields the merge reads. Kept structural so this module needs nothing
 * from jobHistory.ts, which imports it.
 */
interface ReissuableRecord {
  sourceId: string;
  title: string | null;
  intervals: Array<{ listedAt: string; removedAt: string | null }>;
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  const values = map.get(key);
  if (values) {
    values.push(value);
  } else {
    map.set(key, [value]);
  }
}

function timeOf(slot: string): string {
  return slot.slice(slot.lastIndexOf("\u0000") + 1);
}

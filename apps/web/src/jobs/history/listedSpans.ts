import type { JobHistory, JobHistoryRecord } from "./jobHistory";

import { DAY_MS } from "@/time/duration";

const sourceStarts = new WeakMap<JobHistory, Map<string, string>>();

export function sourceFirstCollected(history: JobHistory): Map<string, string> {
  const cached = sourceStarts.get(history);
  if (cached) {
    return cached;
  }
  const starts = new Map<string, string>();
  for (const record of Object.values(history.jobs)) {
    const listed = record.intervals[0]?.listedAt;
    const current = starts.get(record.sourceId);
    if (listed && (!current || Date.parse(listed) < Date.parse(current))) {
      starts.set(record.sourceId, listed);
    }
  }
  sourceStarts.set(history, starts);
  return starts;
}

export function closedSpanDays(
  record: JobHistoryRecord,
  starts: ReadonlyMap<string, string>,
  index: number,
): number | null {
  const interval = record.intervals[index];
  if (
    !interval ||
    interval.removedAt === null ||
    (index === 0 && interval.listedAt === starts.get(record.sourceId))
  ) {
    return null;
  }
  return (
    (Date.parse(interval.removedAt) - Date.parse(interval.listedAt)) / DAY_MS
  );
}

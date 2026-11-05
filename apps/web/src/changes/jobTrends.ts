import type { JobHistory, JobHistoryRecord } from "./jobHistory";

import { ANNUAL_FACTOR } from "@/jobs/payUnits";
import { isTechOccupation } from "@/jobs/occupations";
import { todayIso } from "@/time/buffaloDate";

/** Buffalo calendar dates, both inclusive: `2026-09-01` to `2026-09-30`. */
export interface DateRange {
  from: string;
  to: string;
}

export interface DailyJobActivity {
  date: string;
  /** False when no snapshot ran that day; `active` is then unknown. */
  observed: boolean;
  /** Postings listed in the day's last snapshot. */
  active: number | null;
  /** Postings listed for the first time, plus reopenings. */
  opened: number;
  /** Of `opened`, postings listed again after being removed. */
  reopened: number;
  /**
   * Postings already listed when their source was first collected. They
   * measure coverage growing, not hiring, so they are not `opened`.
   */
  onboarded: number;
  /** Postings the source stopped listing. */
  closed: number;
}

export interface PayStats {
  /** Share of postings stating pay, from 0 to 1; null with no postings. */
  disclosedShare: number | null;
  /** Median USD midpoint annualized at 2080 hours; null without pay. */
  medianAnnual: number | null;
}

export interface JobGroup extends PayStats {
  /** The grouped value; null when unstated. */
  value: string | null;
  /**
   * How the value reads: the employer's own name, the O*NET title, otherwise
   * the value.
   */
  label: string | null;
  /** Postings listed in any snapshot in the range. */
  active: number;
  opened: number;
  closed: number;
}

export const JOB_DIMENSIONS = {
  employer: (record: JobHistoryRecord) =>
    record.canonicalEmployer ?? record.employer,
  source: (record: JobHistoryRecord) => record.sourceId,
  sector: (record: JobHistoryRecord) => record.sector,
  seniority: (record: JobHistoryRecord) => record.seniority,
  degree: (record: JobHistoryRecord) => record.degree,
  workMode: (record: JobHistoryRecord) => record.workMode,
  /** The O*NET-SOC code; null until Jev codes the posting. */
  occupation: (record: JobHistoryRecord) => record.occupation?.code ?? null,
  /** "tech" or "other" by `isTechOccupation`; null while uncoded. */
  tech: (record: JobHistoryRecord) =>
    record.occupation === null
      ? null
      : isTechOccupation(record.occupation.code)
        ? "tech"
        : "other",
};

/** A posting coded to a tech occupation; uncoded postings are not tech. */
export function isTechRecord(record: JobHistoryRecord): boolean {
  return JOB_DIMENSIONS.tech(record) === "tech";
}

export type JobDimension = keyof typeof JOB_DIMENSIONS;

export interface JobTrends {
  range: DateRange;
  /** Days in the range without a snapshot. */
  missingDays: string[];
  daily: DailyJobActivity[];
  totals: Omit<DailyJobActivity, "date" | "observed" | "active">;
  /** Postings listed in any snapshot in the range. */
  active: number;
  /**
   * Median days from listing to removal for postings removed in the range.
   * Postings already listed when their source was first collected are left
   * out, because their true listing date is unknown.
   */
  medianDaysOpen: { days: number | null; postings: number };
  pay: PayStats;
  by: Record<JobDimension, JobGroup[]>;
}

const DAY_MS = 86_400_000;

const buffaloDay = (timestamp: string) => todayIso(new Date(timestamp));

function daysBetween(range: DateRange): string[] {
  const days: string[] = [];
  for (
    let day = Date.parse(`${range.from}T00:00:00Z`);
    day <= Date.parse(`${range.to}T00:00:00Z`);
    day += DAY_MS
  ) {
    days.push(new Date(day).toISOString().slice(0, 10));
  }
  return days;
}

function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) {
    return null;
  }
  return sorted.length % 2
    ? (sorted[middle] ?? null)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function annualPay(record: JobHistoryRecord): number | null {
  const pay = record.pay;
  if (pay?.currency !== "USD") {
    return null;
  }
  const low = pay.min ?? pay.max ?? 0;
  const high = pay.max ?? pay.min ?? 0;
  return ((low + high) / 2) * ANNUAL_FACTOR[pay.period];
}

function payStats(records: readonly JobHistoryRecord[]): PayStats {
  const annual = records.flatMap((record) => {
    const pay = annualPay(record);
    return pay === null ? [] : [pay];
  });
  return {
    disclosedShare: records.length
      ? records.filter((record) => record.pay !== null).length / records.length
      : null,
    medianAnnual: median(annual),
  };
}

const listedAt = (
  interval: JobHistoryRecord["intervals"][number],
  time: number,
) =>
  Date.parse(interval.listedAt) <= time &&
  (interval.removedAt === null || Date.parse(interval.removedAt) > time);

/** One span's opening, classified. */
type Opening = "opened" | "reopened" | "onboarded";

interface PostingInRange {
  record: JobHistoryRecord;
  openings: Array<{ day: string; kind: Opening }>;
  closings: Array<{ day: string; daysOpen: number | null }>;
  active: boolean;
}

/**
 * Trends over a range of Buffalo calendar days: daily listed, opened, and
 * closed counts, how long removed postings stayed up, and the same counts by
 * employer, source, sector, seniority, degree, work mode, and occupation. `where`
 * narrows the postings counted (for example to `isTechRecord`); when a source
 * was first collected is still read from every posting.
 */
export function jobTrends(
  history: JobHistory,
  range: DateRange,
  where: (record: JobHistoryRecord) => boolean = () => true,
): JobTrends {
  const days = daysBetween(range);
  const inRange = new Set(days);
  const dayClose = new Map<string, number>();
  for (const snapshot of history.snapshots) {
    const day = buffaloDay(snapshot);
    if (inRange.has(day)) {
      dayClose.set(day, Math.max(dayClose.get(day) ?? 0, Date.parse(snapshot)));
    }
  }
  const rangeSnapshots = history.snapshots
    .filter((snapshot) => inRange.has(buffaloDay(snapshot)))
    .map(Date.parse);

  const sourceFirstSeen = new Map<string, string>();
  for (const record of Object.values(history.jobs)) {
    const first = record.intervals[0]?.listedAt;
    const seen = sourceFirstSeen.get(record.sourceId);
    if (first && (!seen || Date.parse(first) < Date.parse(seen))) {
      sourceFirstSeen.set(record.sourceId, first);
    }
  }

  const postings: PostingInRange[] = Object.values(history.jobs)
    .filter(where)
    .map((record) => {
      const posting: PostingInRange = {
        record,
        openings: [],
        closings: [],
        active: rangeSnapshots.some((time) =>
          record.intervals.some((interval) => listedAt(interval, time)),
        ),
      };
      record.intervals.forEach(({ listedAt: start, removedAt: end }, index) => {
        const onboarded =
          index === 0 && start === sourceFirstSeen.get(record.sourceId);
        if (inRange.has(buffaloDay(start))) {
          posting.openings.push({
            day: buffaloDay(start),
            kind: onboarded ? "onboarded" : index > 0 ? "reopened" : "opened",
          });
        }
        if (end !== null && inRange.has(buffaloDay(end))) {
          posting.closings.push({
            day: buffaloDay(end),
            daysOpen: onboarded
              ? null
              : (Date.parse(end) - Date.parse(start)) / DAY_MS,
          });
        }
      });
      return posting;
    });

  const daily = days.map((date): DailyJobActivity => {
    const close = dayClose.get(date);
    const openings = postings.flatMap((posting) =>
      posting.openings.filter((opening) => opening.day === date),
    );
    return {
      date,
      observed: close !== undefined,
      active:
        close === undefined
          ? null
          : postings.filter((posting) =>
              posting.record.intervals.some((interval) =>
                listedAt(interval, close),
              ),
            ).length,
      opened: openings.filter((opening) => opening.kind !== "onboarded").length,
      reopened: openings.filter((opening) => opening.kind === "reopened")
        .length,
      onboarded: openings.filter((opening) => opening.kind === "onboarded")
        .length,
      closed: postings.flatMap((posting) =>
        posting.closings.filter((closing) => closing.day === date),
      ).length,
    };
  });

  const active = postings.filter((posting) => posting.active);
  const daysOpen = postings.flatMap((posting) =>
    posting.closings.flatMap((closing) =>
      closing.daysOpen === null ? [] : [closing.daysOpen],
    ),
  );
  const sum = (field: "opened" | "reopened" | "onboarded" | "closed") =>
    daily.reduce((total, day) => total + day[field], 0);

  return {
    range,
    missingDays: daily.filter((day) => !day.observed).map((day) => day.date),
    daily,
    totals: {
      opened: sum("opened"),
      reopened: sum("reopened"),
      onboarded: sum("onboarded"),
      closed: sum("closed"),
    },
    active: active.length,
    medianDaysOpen: { days: median(daysOpen), postings: daysOpen.length },
    pay: payStats(active.map((posting) => posting.record)),
    by: {
      employer: groupBy(postings, "employer"),
      source: groupBy(postings, "source"),
      sector: groupBy(postings, "sector"),
      seniority: groupBy(postings, "seniority"),
      degree: groupBy(postings, "degree"),
      workMode: groupBy(postings, "workMode"),
      occupation: groupBy(postings, "occupation"),
      tech: groupBy(postings, "tech"),
    },
  };
}

function groupBy(
  postings: readonly PostingInRange[],
  dimension: JobDimension,
): JobGroup[] {
  const groups = new Map<string | null, PostingInRange[]>();
  for (const posting of postings) {
    if (
      posting.active ||
      posting.openings.length > 0 ||
      posting.closings.length > 0
    ) {
      const value = JOB_DIMENSIONS[dimension](posting.record);
      groups.set(value, [...(groups.get(value) ?? []), posting]);
    }
  }
  return [...groups]
    .map(([value, members]): JobGroup => {
      const active = members.filter((posting) => posting.active);
      const latest = members.at(-1)?.record;
      return {
        value,
        label:
          dimension === "employer"
            ? (latest?.employer ?? value)
            : dimension === "occupation"
              ? (latest?.occupation?.title ?? value)
              : value,
        active: active.length,
        opened: members.reduce(
          (total, posting) =>
            total +
            posting.openings.filter((opening) => opening.kind !== "onboarded")
              .length,
          0,
        ),
        closed: members.reduce(
          (total, posting) => total + posting.closings.length,
          0,
        ),
        ...payStats(active.map((posting) => posting.record)),
      };
    })
    .sort(
      (left, right) =>
        right.active - left.active ||
        (left.label ?? "").localeCompare(right.label ?? ""),
    );
}

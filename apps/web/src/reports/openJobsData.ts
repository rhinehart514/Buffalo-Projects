import { type JobPay } from "@buffalo/schema";

import type { JobHistory, JobHistoryRecord } from "@/changes/jobHistory";
import { correctJobHistory } from "@/changes/jobHistory";
import { MIN_DAYS_LISTED_SAMPLE } from "@/changes/listingTenure";
import { isPlausibleJobPay } from "@/jobs/payPlausibility";
import type { PublicJob } from "@/jobs/publicJobSchema";
import type { Sector } from "@/jobs/schema";
import { csvCell } from "@/lib/csvCell";
import { todayIso } from "@/time/buffaloDate";

/**
 * Buffalo Projects' open jobs data: the live jobs file, the full history file,
 * and the figures /data/jobs leads with. Every figure here is computed from
 * the same committed files the downloads are built from, so a reader can
 * recompute any number on the page from the CSVs.
 */

export const DATA_JOBS_PATH = "/data/jobs";
export const LIVE_JOBS_CSV_PATH = "/data/jobs/jobs.csv";
export const JOB_HISTORY_CSV_PATH = "/data/jobs/history.csv";

const DAY_MS = 86_400_000;

export const LIVE_JOBS_CSV_HEADINGS = [
  "id",
  "title",
  "employer",
  "scope",
  "city",
  "region",
  "sector",
  "work_mode",
  "employment_type",
  "seniority",
  "seniority_basis",
  "degree",
  "degree_basis",
  "pay_min",
  "pay_max",
  "pay_period",
  "pay_currency",
  "posted_at",
  "first_seen_at",
  "deadline",
  "checked_at",
  "source_organization",
  "application_url",
] as const;

export const JOB_HISTORY_CSV_HEADINGS = [
  "job_key",
  "source_id",
  "employer",
  "title",
  "wny",
  "sector",
  "work_mode",
  "seniority",
  "degree",
  "occupation_code",
  "occupation_title",
  "pay_min",
  "pay_max",
  "pay_period",
  "pay_currency",
  "listed_at",
  "removed_at",
  "days_listed",
  "listed_when_source_first_read",
] as const;

/** What each column of the two files holds, as the page documents it. */
export const LIVE_JOBS_COLUMNS: Readonly<
  Record<(typeof LIVE_JOBS_CSV_HEADINGS)[number], string>
> = {
  id: "Buffalo Projects job ID. Stays the same from day to day.",
  title: "As the employer wrote it.",
  employer: "The hiring employer.",
  scope:
    "wny, or remote-us for fully remote jobs at WNY companies. Remote-us jobs are left out of WNY counts.",
  city: "As posted.",
  region: "State, as posted.",
  sector: "The employer's sector.",
  work_mode: "onsite, hybrid, remote, or unknown.",
  employment_type:
    "full_time, part_time, seasonal, contract, and so on, or unknown.",
  seniority: "intern, entry, mid, senior, lead, or executive.",
  seniority_basis:
    "posting when the posting states it, classified when our model decided it.",
  degree: "required, preferred, or not_required.",
  degree_basis: "posting or classified, as for seniority.",
  pay_min: "Lowest pay the posting states. Blank when it states none.",
  pay_max: "Highest pay the posting states.",
  pay_period: "hour, week, month, or year.",
  pay_currency: "USD in nearly every row.",
  posted_at: "The date the employer gives.",
  first_seen_at: "When we first saw the posting.",
  deadline: "Application deadline, when the posting gives one.",
  checked_at: "When we last saw it on the employer's site.",
  source_organization: "Whose career site we read it from.",
  application_url: "The employer's application page.",
};

/** History columns that the jobs file does not have. */
export const JOB_HISTORY_COLUMNS = {
  job_key: "Stable key for the posting across every snapshot.",
  source_id: "The career site it was read from.",
  wny: "false for remote jobs at WNY companies.",
  occupation_code:
    "O*NET-SOC code our model assigned. Blank when it chose none.",
  occupation_title: "The O*NET title for that code.",
  listed_at:
    "When this listing went up. A posting relisted after removal has a second row.",
  removed_at: "When it came down. Blank while it is still listed.",
  days_listed:
    "removed_at minus listed_at, in days. Blank while listed, or when listed_when_source_first_read is true.",
  listed_when_source_first_read:
    "true when the posting was already up the first time we read its source, so its real start is unknown.",
} as const;

export interface PreviewRow {
  id: string | null;
  title: string | null;
  employer: string | null;
  place: string;
  sector: string;
  pay: JobPay | null;
}

/**
 * A sample of the file: the newest WNY job at each of the `count` employers
 * with the most jobs listed. The newest rows alone come from whichever source
 * refreshed last, so they misrepresent the file.
 */
export function previewRows(
  live: readonly { job: PublicJob; scope: "wny" | "remote-us" }[],
  count: number,
): PreviewRow[] {
  const byEmployer = new Map<string, (typeof live)[number][]>();
  for (const entry of live) {
    if (entry.scope !== "wny") {
      continue;
    }
    const employer = entry.job.employer ?? entry.job.source.organization ?? "";
    byEmployer.set(employer, [...(byEmployer.get(employer) ?? []), entry]);
  }
  const newestFirst = (
    left: (typeof live)[number],
    right: (typeof live)[number],
  ) =>
    right.job.firstSeenAt.localeCompare(left.job.firstSeenAt) ||
    (left.job.id ?? "").localeCompare(right.job.id ?? "");
  return [...byEmployer.values()]
    .sort((left, right) => right.length - left.length)
    .slice(0, count)
    .map((jobs) => [...jobs].sort(newestFirst)[0]!)
    .map(({ job, scope }) => ({
      id: job.id,
      title: job.title,
      employer: job.employer ?? job.source.organization,
      place:
        scope === "remote-us"
          ? "Remote (US)"
          : (job.location.city ?? job.location.region ?? "Not stated"),
      sector: job.sector,
      pay: statedPay(job),
    }));
}

type Cell = string | number | null | undefined;

function csv(headings: readonly string[], rows: readonly Cell[][]): string {
  const lines = [headings, ...rows].map((row) => row.map(csvCell).join(","));
  return `${lines.join("\n")}\n`;
}

/**
 * Pay the posting itself states, as the jobs API publishes it: a quote-backed
 * or hiring-system fact that passes the plausibility check. Never an estimate.
 */
export function statedPay(job: PublicJob) {
  const pay = job.facts.pay;
  return pay &&
    (pay.origin === "source-field" || pay.quote) &&
    isPlausibleJobPay(pay.value)
    ? pay.value
    : null;
}

/**
 * One row per listed job, built from the jobs API record so the file and the
 * API never disagree. `scope` is "remote-us" for remote openings at WNY
 * companies, which the reports leave out of WNY counts.
 */
export function liveJobsCsv(
  jobs: readonly { job: PublicJob; scope: "wny" | "remote-us" }[],
): string {
  return csv(
    LIVE_JOBS_CSV_HEADINGS,
    jobs.map(({ job, scope }) => {
      const pay = statedPay(job);
      return [
        job.id,
        job.title,
        job.employer ?? job.source.organization,
        scope,
        job.location.city,
        job.location.region,
        job.sector,
        job.workMode,
        job.employmentType,
        job.attributes.seniority?.value,
        job.attributes.seniority?.basis,
        job.attributes.degree?.value,
        job.attributes.degree?.basis,
        pay?.min,
        pay?.max,
        pay?.period,
        pay?.currency,
        job.postedAt,
        job.firstSeenAt,
        job.deadline,
        job.checkedAt,
        job.source.organization,
        job.applicationUrl ?? job.url,
      ];
    }),
  );
}

/** When each source was first read: its earliest listing in the history. */
function sourceStarts(history: JobHistory): Map<string, string> {
  const starts = new Map<string, string>();
  for (const record of Object.values(history.jobs)) {
    const listed = record.intervals[0]?.listedAt;
    const current = starts.get(record.sourceId);
    if (listed && (!current || Date.parse(listed) < Date.parse(current))) {
      starts.set(record.sourceId, listed);
    }
  }
  return starts;
}

/**
 * One row per listed span: a posting taken down and listed again has two.
 * `listed_when_source_first_read` marks spans already up the first time we
 * read their source; their real start is unknown, so `days_listed` is blank
 * for them, the same rule every median on the site follows.
 */
export function jobHistoryCsv(raw: JobHistory): string {
  const history = correctJobHistory(raw);
  const starts = sourceStarts(history);
  const rows = Object.entries(history.jobs).flatMap(([key, record]) => {
    const pay = record.pay && isPlausibleJobPay(record.pay) ? record.pay : null;
    return record.intervals.map((interval, index) => {
      const atSourceStart =
        index === 0 && interval.listedAt === starts.get(record.sourceId);
      const days =
        interval.removedAt === null || atSourceStart
          ? null
          : Math.round(
              ((Date.parse(interval.removedAt) -
                Date.parse(interval.listedAt)) /
                DAY_MS) *
                10,
            ) / 10;
      return [
        key,
        record.sourceId,
        record.employer,
        record.title,
        String(record.regional),
        record.sector,
        record.workMode,
        record.seniority,
        record.degree,
        record.occupation?.code,
        record.occupation?.title,
        pay?.min,
        pay?.max,
        pay?.period,
        pay?.currency,
        interval.listedAt,
        interval.removedAt,
        days,
        String(atSourceStart),
      ];
    });
  });
  return csv(JOB_HISTORY_CSV_HEADINGS, rows);
}

export interface SectorDaysListed {
  sector: Sector;
  /** Median whole days listed, over spans that closed. */
  days: number;
  /** Closed spans the median is taken over. */
  postings: number;
}

export interface Share {
  count: number;
  of: number;
}

export interface OpenJobsSummary {
  /** When the live snapshot was generated. */
  asOf: string;
  live: {
    jobs: number;
    wnyJobs: number;
    employers: number;
    sources: number;
    healthySources: number;
    /** Live WNY jobs whose posting states pay. */
    payPosted: Share;
  };
  history: {
    /** Buffalo date of the first snapshot. */
    since: string;
    snapshots: number;
    /** WNY postings ever listed. */
    postings: number;
    employers: number;
    /** Listed spans in the history file, one row each. */
    rows: number;
  };
  daysListed: {
    all: { days: number; postings: number } | null;
    /** Sectors with at least `MIN_DAYS_LISTED_SAMPLE` closed spans, slowest first. */
    bySector: SectorDaysListed[];
  };
  /** WNY postings whose degree requirement is stated or classified. */
  degree: { required: number; preferred: number; notRequired: number };
  /** WNY postings whose work mode is stated or classified. */
  workMode: { onsite: number; hybrid: number; remote: number };
}

function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) {
    return null;
  }
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Days each closed span stayed up, leaving out spans open at a source's first read. */
function closedSpanDays(
  record: JobHistoryRecord,
  starts: Map<string, string>,
): number[] {
  return record.intervals.flatMap((interval, index) =>
    interval.removedAt === null ||
    (index === 0 && interval.listedAt === starts.get(record.sourceId))
      ? []
      : [
          (Date.parse(interval.removedAt) - Date.parse(interval.listedAt)) /
            DAY_MS,
        ],
  );
}

export function openJobsSummary(input: {
  history: JobHistory;
  live: readonly { job: PublicJob; scope: "wny" | "remote-us" }[];
  asOf: string;
  sources: { total: number; healthy: number };
}): OpenJobsSummary {
  const history = correctJobHistory(input.history);
  const starts = sourceStarts(history);
  const records = Object.values(history.jobs).filter(
    (record) => record.regional,
  );
  const wny = input.live.filter(({ scope }) => scope === "wny");

  const allDays: number[] = [];
  const bySectorDays = new Map<Sector, number[]>();
  for (const record of records) {
    const days = closedSpanDays(record, starts);
    allDays.push(...days);
    const sector = record.sector as Sector;
    bySectorDays.set(sector, [...(bySectorDays.get(sector) ?? []), ...days]);
  }
  const allMedian = median(allDays);

  const count = <T>(values: readonly T[], value: T) =>
    values.filter((entry) => entry === value).length;
  const degrees = records.map((record) => record.degree);
  const modes = records.map((record) => record.workMode);

  return {
    asOf: input.asOf,
    live: {
      jobs: input.live.length,
      wnyJobs: wny.length,
      employers: new Set(
        input.live.map(({ job }) =>
          (job.employer ?? job.source.organization ?? "").toLowerCase(),
        ),
      ).size,
      sources: input.sources.total,
      healthySources: input.sources.healthy,
      payPosted: {
        count: wny.filter(({ job }) => statedPay(job) !== null).length,
        of: wny.length,
      },
    },
    history: {
      since: todayIso(new Date(history.snapshots[0] ?? history.updatedAt)),
      snapshots: history.snapshots.length,
      postings: records.length,
      employers: new Set(
        records.map((record) => record.canonicalEmployer ?? record.employer),
      ).size,
      rows: Object.values(history.jobs).reduce(
        (total, record) => total + record.intervals.length,
        0,
      ),
    },
    daysListed: {
      all:
        allMedian !== null && allDays.length >= MIN_DAYS_LISTED_SAMPLE
          ? { days: Math.round(allMedian), postings: allDays.length }
          : null,
      bySector: [...bySectorDays]
        .filter(([, days]) => days.length >= MIN_DAYS_LISTED_SAMPLE)
        .map(([sector, days]) => ({
          sector,
          days: Math.round(median(days)!),
          postings: days.length,
        }))
        .sort(
          (left, right) =>
            right.days - left.days || right.postings - left.postings,
        ),
    },
    degree: {
      required: count(degrees, "required"),
      preferred: count(degrees, "preferred"),
      notRequired: count(degrees, "not_required"),
    },
    workMode: {
      onsite: count(modes, "onsite"),
      hybrid: count(modes, "hybrid"),
      remote: count(modes, "remote"),
    },
  };
}

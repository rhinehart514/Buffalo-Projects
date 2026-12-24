import { z } from "zod";

import { isEmployerOptedOut } from "@/jobs/employerOptOuts";
import { mayCarryEstimatedPay, samePay } from "@/jobs/estimatedPay";
import { payReadAfterFix, type JobHistory } from "@/jobs/history/jobHistory";
import { countsInWnyLaborMarket } from "@/jobs/jobScope";
import { PAUSED_SOURCES } from "@/jobs/pausedSources";
import { employerPayRange } from "@/jobs/payFactAdmission";
import { identifiesOpening } from "@/jobs/read";
import {
  CompensationSchema,
  EmploymentTypeSchema,
  JobFactsSchema,
  SectorSchema,
  SourceTierSchema,
  WorkModeSchema,
} from "@/jobs/schema";
import { employerStatedPay } from "@/jobs/trust";
import { toCsv } from "@/lib/csv";
import { median } from "@/lib/median";
import { jobKey } from "@/publicData/jobIds";
import { DAY_MS } from "@/time/duration";

/**
 * A monthly jobs report is frozen from one committed jobs snapshot. Snapshot
 * schemas change over time, so the input reads only the fields every version
 * has carried, and the output is a self-contained edition that never reads the
 * live corpus again.
 */

const EditionJobSchema = z.object({
  id: z.string().nullable().optional(),
  sourceId: z.string(),
  title: z.string().nullable(),
  employer: z.string().nullable(),
  canonicalEmployer: z.string().nullable().optional(),
  url: z.string().nullable(),
  applicationUrl: z.string().nullable(),
  source: z.object({
    organization: z.string().nullable(),
    sourceUrl: z.string().nullable(),
  }),
  location: z.object({
    original: z.string().nullable(),
    display: z.string().nullable(),
    city: z.string().nullable(),
    region: z.string().nullable(),
    country: z.string().nullable().optional(),
  }),
  compensation: z
    .object({
      original: z.string().nullable(),
      currency: z.string().nullable(),
      min: z.number().nullable(),
      max: z.number().nullable(),
      period: CompensationSchema.shape.period,
      /** Absent before collectors recorded who stated the pay. */
      provenance: CompensationSchema.shape.provenance.optional(),
    })
    .nullable(),
  /** Absent before facts were read from descriptions. */
  facts: z.object({ pay: JobFactsSchema.shape.pay }).optional(),
  sector: SectorSchema,
  sourceTier: SourceTierSchema,
  workMode: WorkModeSchema,
  employmentType: EmploymentTypeSchema,
  freshness: z.string(),
  postedAt: z.string().nullable(),
  deadline: z.string().nullable().optional(),
  checkedAt: z.string(),
  evidenceBasis: z.string(),
});
type EditionJob = z.infer<typeof EditionJobSchema>;

export const EditionSnapshotSchema = z.object({
  generatedAt: z.string(),
  jobs: z.array(EditionJobSchema),
});
export type EditionSnapshot = z.infer<typeof EditionSnapshotSchema>;

const CountSchema = z.object({ key: z.string(), count: z.number().int() });
const ExcludedSourceSchema = z.object({
  organization: z.string(),
  pausedOn: z.string(),
  openings: z.number().int(),
});
type ExcludedSource = z.infer<typeof ExcludedSourceSchema>;

const PayRangeSchema = z.object({
  count: z.number().int(),
  medianLow: z.number().nullable(),
  medianHigh: z.number().nullable(),
});

export const JobsEditionSchema = z.object({
  edition: z.string().regex(/^\d{4}-\d{2}$/),
  slug: z.string(),
  monthLabel: z.string(),
  publishedOn: z.string(),
  rebuiltOn: z.string(),
  sourceCommit: z.string(),
  snapshotGeneratedAt: z.string(),
  checkedFrom: z.string(),
  checkedThrough: z.string(),
  openings: z.number().int(),
  employerCount: z.number().int(),
  sourceCount: z.number().int(),
  carriedForward: z.number().int(),
  /**
   * Sources left out because we stopped reading them before the edition was
   * published (`withoutPausedSources`), with the openings they would have
   * added. Absent on editions published before any source was paused.
   */
  excludedSources: z.array(ExcludedSourceSchema).optional(),
  employers: z.array(CountSchema),
  /**
   * Openings by source organization, every source. Lets a later edition
   * compare like for like on the sources both editions read. Absent on
   * editions frozen before it was recorded.
   */
  sources: z.array(CountSchema).optional(),
  sectors: z.array(CountSchema),
  sourceTiers: z.array(CountSchema),
  workModes: z.array(CountSchema),
  employmentTypes: z.array(CountSchema),
  listingAge: z.object({
    withinWeek: z.number().int(),
    withinMonth: z.number().int(),
    overMonth: z.number().int(),
    unknown: z.number().int(),
  }),
  pay: z.object({
    listed: z.number().int(),
    /** Sources that supplied the listed pay. Absent on older editions. */
    sources: z.number().int().optional(),
    salaried: PayRangeSchema,
    hourly: PayRangeSchema,
  }),
  /**
   * How `pay` was counted (see `EMPLOYER_PAY_COUNTED_FROM`). Absent on editions
   * that counted only the hiring system's pay field. Shares counted two ways
   * are not a trend: compare them only where `samePayBasis` holds.
   */
  payBasis: z.literal("employer-stated").optional(),
});
export type JobsEdition = z.infer<typeof JobsEditionSchema>;

/** True when two editions counted pay the same way. */
export function samePayBasis(left: JobsEdition, right: JobsEdition): boolean {
  return left.payBasis === right.payBasis;
}

interface JobsEditionIdentity {
  edition: string;
  slug: string;
  monthLabel: string;
  publishedOn: string;
  rebuiltOn: string;
  sourceCommit: string;
  excludedSources?: ExcludedSource[];
}

function employerName(job: EditionJob): string {
  return (job.employer ?? job.source.organization ?? "").trim();
}

function sourceOrganization(job: EditionJob): string {
  return (job.source.organization ?? employerName(job)).trim();
}

function applicationUrl(job: EditionJob): string | null {
  return job.applicationUrl ?? job.url ?? job.source.sourceUrl;
}

/**
 * The publication rule: a current, attributable listing with a way to apply,
 * from an employer that has not asked to be left out, counted in the WNY
 * labor market (`countsInWnyLaborMarket`). US-remote openings at WNY
 * companies are listed on the site but are not WNY openings, so no edition
 * counts them.
 */
function isEditionOpening(job: EditionJob): boolean {
  return (
    job.freshness === "current" &&
    !isEmployerOptedOut(job) &&
    identifiesOpening(job) &&
    countsInWnyLaborMarket(job)
  );
}

function editionOpenings(snapshot: EditionSnapshot): EditionJob[] {
  return snapshot.jobs.filter(isEditionOpening);
}

/**
 * Clears pay a snapshot read where it may have been a Consider estimate (see
 * `mayCarryEstimatedPay`), keeping it only when `verified`, the current job
 * history, read the same range for the posting after the fix. Freezing an
 * edition always applies this, so rerunning an old commit stays corrected.
 */
export function correctEditionSnapshot(
  snapshot: EditionSnapshot,
  verified: JobHistory | null,
): EditionSnapshot {
  return {
    ...snapshot,
    jobs: snapshot.jobs.map((job) => {
      const pay = job.compensation;
      if (
        pay === null ||
        !mayCarryEstimatedPay(job.sourceId, snapshot.generatedAt)
      ) {
        return job;
      }
      const confirmed =
        verified !== null &&
        samePay(
          payReadAfterFix(verified, jobKey({ ...job, id: job.id ?? null })),
          pay,
        );
      return confirmed ? job : { ...job, compensation: null, facts: undefined };
    }),
  };
}

/**
 * Editions published from this day count the pay the site shows as the
 * employer's (`employerStatedPay`), including pay stated only in the posting's
 * text. Earlier ones counted whatever the hiring system's pay field held, and
 * still do when rebuilt, so rerunning an old edition reproduces it.
 */
const EMPLOYER_PAY_COUNTED_FROM = "2026-12-24";

function payBasisOf(publishedOn: string): JobsEdition["payBasis"] {
  return publishedOn < EMPLOYER_PAY_COUNTED_FROM
    ? undefined
    : "employer-stated";
}

/** Each job with the pay an edition published on `publishedOn` counts. */
export function withCountedPay(
  snapshot: EditionSnapshot,
  publishedOn: string,
): EditionSnapshot {
  if (payBasisOf(publishedOn) === undefined) {
    return snapshot;
  }
  return {
    ...snapshot,
    jobs: snapshot.jobs.map((job) => {
      const field = job.compensation;
      const evidence = {
        compensation: field && {
          ...field,
          provenance: field.provenance ?? "unknown",
        },
        facts: { pay: job.facts?.pay ?? null },
      };
      const original = employerStatedPay(evidence);
      if (original === null) {
        return { ...job, compensation: null };
      }
      const range = employerPayRange(evidence);
      return {
        ...job,
        compensation: {
          original,
          currency: range?.currency ?? null,
          min: range?.min ?? null,
          max: range?.max ?? null,
          period: range?.period ?? "unknown",
        },
      };
    }),
  };
}

/**
 * Drops postings from sources paused on or before `publishedOn`
 * (`PAUSED_SOURCES`, e.g. a robots.txt that disallows us). The site takes
 * those postings down, so an edition published after the pause leaves them
 * out too, even when its snapshot predates the pause. Editions published
 * earlier keep them, so rerunning an old edition reproduces it.
 */
export function withoutPausedSources(
  snapshot: EditionSnapshot,
  publishedOn: string,
): { snapshot: EditionSnapshot; excludedSources: ExcludedSource[] } {
  const paused = new Map(
    PAUSED_SOURCES.filter((source) => source.pausedOn <= publishedOn).map(
      (source) => [source.sourceId, source.pausedOn],
    ),
  );
  const excluded = new Map<string, ExcludedSource>();
  for (const job of snapshot.jobs) {
    const pausedOn = paused.get(job.sourceId);
    if (pausedOn === undefined || !isEditionOpening(job)) {
      continue;
    }
    const entry = excluded.get(job.sourceId) ?? {
      organization: employerName(job),
      pausedOn,
      openings: 0,
    };
    entry.openings += 1;
    excluded.set(job.sourceId, entry);
  }
  return {
    snapshot: {
      ...snapshot,
      jobs: snapshot.jobs.filter((job) => !paused.has(job.sourceId)),
    },
    excludedSources: [...excluded.values()].sort(
      (left, right) =>
        right.openings - left.openings ||
        left.organization.localeCompare(right.organization),
    ),
  };
}

function countBy(
  jobs: readonly EditionJob[],
  read: (job: EditionJob) => string,
): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    const key = read(job);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .map(([key, count]) => ({ key, count }))
    .sort(
      (left, right) =>
        right.count - left.count || left.key.localeCompare(right.key),
    );
}

function payRange(jobs: readonly EditionJob[], period: string) {
  const ranges = jobs
    .map((job) => job.compensation)
    .filter(
      (pay): pay is NonNullable<EditionJob["compensation"]> =>
        pay?.period === period && (pay.min !== null || pay.max !== null),
    );
  return {
    count: ranges.length,
    medianLow: median(ranges.map((pay) => pay.min ?? pay.max!)),
    medianHigh: median(ranges.map((pay) => pay.max ?? pay.min!)),
  };
}

const RELATIVE_POSTED =
  /^posted\s+(today|yesterday|(\d+)(\+)?\s+days?\s+ago)$/i;

/**
 * Days a listing had been posted when it was checked. Workday reports relative
 * text ("Posted 30+ Days Ago"); a "+" bound is kept as its lower limit.
 */
export function listingAgeDays(job: EditionJob): number | null {
  const posted = job.postedAt?.trim();
  if (!posted) {
    return null;
  }
  const relative = RELATIVE_POSTED.exec(posted);
  if (relative) {
    const [, phrase, days, openEnded] = relative;
    if (/^today$/i.test(phrase!)) {
      return 0;
    }
    if (/^yesterday$/i.test(phrase!)) {
      return 1;
    }
    return Number(days) + (openEnded ? 1 : 0);
  }
  const postedAt = Date.parse(posted);
  const checkedAt = Date.parse(job.checkedAt);
  if (Number.isNaN(postedAt) || Number.isNaN(checkedAt)) {
    return null;
  }
  return Math.max(0, Math.floor((checkedAt - postedAt) / DAY_MS));
}

function listingAge(jobs: readonly EditionJob[]) {
  const age = { withinWeek: 0, withinMonth: 0, overMonth: 0, unknown: 0 };
  for (const job of jobs) {
    const days = listingAgeDays(job);
    if (days === null) {
      age.unknown += 1;
    } else if (days <= 7) {
      age.withinWeek += 1;
    } else if (days <= 30) {
      age.withinMonth += 1;
    } else {
      age.overMonth += 1;
    }
  }
  return age;
}

export function buildJobsEdition(
  snapshot: EditionSnapshot,
  identity: JobsEditionIdentity,
): JobsEdition {
  const jobs = editionOpenings(snapshot);
  const checkedDays = jobs.map((job) => job.checkedAt.slice(0, 10)).sort();
  return JobsEditionSchema.parse({
    ...identity,
    snapshotGeneratedAt: snapshot.generatedAt,
    checkedFrom: checkedDays[0] ?? snapshot.generatedAt.slice(0, 10),
    checkedThrough: checkedDays.at(-1) ?? snapshot.generatedAt.slice(0, 10),
    openings: jobs.length,
    employerCount: new Set(jobs.map(employerName)).size,
    sourceCount: new Set(jobs.map((job) => job.sourceId)).size,
    carriedForward: jobs.filter(
      (job) => job.evidenceBasis === "retained-after-failure",
    ).length,
    employers: countBy(jobs, employerName).slice(0, 10),
    sources: countBy(jobs, sourceOrganization),
    sectors: countBy(jobs, (job) => job.sector),
    sourceTiers: countBy(jobs, (job) => job.sourceTier),
    workModes: countBy(jobs, (job) => job.workMode),
    employmentTypes: countBy(jobs, (job) => job.employmentType),
    listingAge: listingAge(jobs),
    pay: {
      listed: jobs.filter((job) => job.compensation).length,
      sources: new Set(
        jobs.filter((job) => job.compensation).map((job) => job.sourceId),
      ).size,
      salaried: payRange(jobs, "year"),
      hourly: payRange(jobs, "hour"),
    },
    payBasis: payBasisOf(identity.publishedOn),
  });
}

function compensationText(job: EditionJob): string {
  const pay = job.compensation;
  if (!pay) {
    return "";
  }
  if (pay.original) {
    return pay.original;
  }
  const amounts = [pay.min, pay.max]
    .filter((value): value is number => value !== null)
    .map((value) => value.toLocaleString("en-US"));
  return amounts.length > 0
    ? `${amounts.join("–")} ${pay.currency ?? "USD"} per ${pay.period}`
    : "";
}

export const JOBS_EDITION_CSV_HEADINGS = [
  "title",
  "employer",
  "location",
  "sector",
  "work_mode",
  "employment_type",
  "compensation",
  "posted",
  "deadline",
  "checked_at",
  "evidence_basis",
  "source_organization",
  "source_url",
  "application_url",
] as const;

export function jobsEditionCsv(snapshot: EditionSnapshot): string {
  const rows = editionOpenings(snapshot).map((job) => [
    job.title,
    employerName(job),
    job.location.display ?? job.location.original,
    job.sector,
    job.workMode,
    job.employmentType,
    compensationText(job),
    job.postedAt,
    job.deadline,
    job.checkedAt,
    job.evidenceBasis,
    job.source.organization,
    job.source.sourceUrl,
    applicationUrl(job),
  ]);
  return toCsv(JOBS_EDITION_CSV_HEADINGS, rows);
}

export function prepareJobsEditionSnapshot(
  snapshot: EditionSnapshot,
  verified: JobHistory,
  publishedOn: string,
) {
  return withoutPausedSources(
    withCountedPay(correctEditionSnapshot(snapshot, verified), publishedOn),
    publishedOn,
  );
}

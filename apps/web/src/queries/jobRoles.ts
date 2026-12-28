import type { JobPay } from "@buffalo/schema";

import type { BuffaloNowJob, BuffaloNowProjection } from "./buffaloNow";
import type { JobCollectionLink } from "./jobCollections";

import { majorGroup } from "@/jobs/occupations";
import {
  MIN_INDEXABLE_ROLE_JOBS,
  rolePath,
  roleSlug,
  singularRoleName,
  SOC_MAJOR_GROUPS,
} from "@/jobs/roles";
import { median } from "@/lib/median";

/**
 * Posted pay is summarized only per pay period: an hourly rate and a salary
 * are never averaged together, and no hourly rate is turned into a salary.
 */
export const SUMMARIZED_PAY_PERIODS = ["hour", "year"] as const;
export type SummarizedPayPeriod = (typeof SUMMARIZED_PAY_PERIODS)[number];

/** The fewest postings with pay in one period a median is shown for. */
export const MIN_PAY_SAMPLE = 5;

export interface PostedPaySummary {
  readonly period: SummarizedPayPeriod;
  /** Postings that list pay in this period. */
  readonly postings: number;
  /** Employers behind those postings. */
  readonly employers: number;
  /** The lowest amount any of them posts. */
  readonly low: number;
  /** The highest amount any of them posts. */
  readonly high: number;
  /** Median of each posting's low end; null below `MIN_PAY_SAMPLE`. */
  readonly medianLow: number | null;
  /** Median of each posting's high end; null below `MIN_PAY_SAMPLE`. */
  readonly medianHigh: number | null;
}

export interface JobRoleSummary {
  readonly slug: string;
  readonly path: string;
  /** O*NET-SOC 2019 code, e.g. "29-1141.00". */
  readonly code: string;
  /** 2018 SOC detailed occupation, e.g. "29-1141". */
  readonly socCode: string;
  /** O*NET's title, e.g. "Registered Nurses". */
  readonly title: string;
  /** One person in the role, for page titles: "Registered Nurse". */
  readonly name: string;
  readonly majorGroup: string;
  readonly majorGroupLabel: string;
  readonly openings: number;
  readonly indexable: boolean;
  readonly employers: number;
  /** Openings whose employer posted pay in a summarized period. */
  readonly postingsWithPay: number;
  readonly pay: readonly PostedPaySummary[];
}

function lowEnd(pay: JobPay): number {
  return pay.min ?? pay.max!;
}

function highEnd(pay: JobPay): number {
  return pay.max ?? pay.min!;
}

/** Posted pay for these openings, one summary per period that has any. */
export function summarizePostedPay(
  jobs: readonly Pick<BuffaloNowJob, "postedPay" | "employer">[],
): readonly PostedPaySummary[] {
  return SUMMARIZED_PAY_PERIODS.flatMap((period) => {
    const posted = jobs.flatMap((job) =>
      job.postedPay &&
      job.postedPay.period === period &&
      job.postedPay.currency === "USD"
        ? [{ pay: job.postedPay, employer: job.employer }]
        : [],
    );
    if (posted.length === 0) {
      return [];
    }
    const sampled = posted.length >= MIN_PAY_SAMPLE;
    const lows = posted.map(({ pay }) => lowEnd(pay));
    const highs = posted.map(({ pay }) => highEnd(pay));
    // A posted amount under half the role's typical low end is a hiring
    // system's placeholder, not the role's pay: Catholic Health lists agency
    // registered nurse openings at "16.00 USD per hour", the state minimum,
    // beside staff nurses at $43–$59. It stays on its own job page as the
    // employer wrote it but never sets the role's lowest posted pay.
    const floor = sampled ? (median(lows) ?? 0) / 2 : 0;
    const typicalLows = lows.filter((low) => low >= floor);
    return [
      {
        period,
        postings: posted.length,
        employers: new Set(posted.map(({ employer }) => employer)).size,
        low: Math.min(...typicalLows),
        high: Math.max(...highs),
        medianLow: sampled ? median(lows) : null,
        medianHigh: sampled ? median(highs) : null,
      },
    ];
  });
}

interface RoleGroup {
  readonly code: string;
  readonly socCode: string;
  readonly title: string;
  readonly jobs: BuffaloNowJob[];
}

function roleGroups(jobs: readonly BuffaloNowJob[]): readonly RoleGroup[] {
  const groups = new Map<string, RoleGroup>();
  for (const job of jobs) {
    const occupation = job.occupation;
    if (!occupation) {
      continue;
    }
    const slug = roleSlug(occupation.title);
    const group = groups.get(slug);
    if (group) {
      group.jobs.push(job);
    } else {
      groups.set(slug, {
        code: occupation.code,
        socCode: occupation.socCode,
        title: occupation.title,
        jobs: [job],
      });
    }
  }
  return [...groups.values()];
}

function summarize(group: RoleGroup): JobRoleSummary {
  const pay = summarizePostedPay(group.jobs);
  const major = majorGroup(group.code);
  return {
    slug: roleSlug(group.title),
    path: rolePath(group.title),
    code: group.code,
    socCode: group.socCode,
    title: group.title,
    name: singularRoleName(group.code, group.title),
    majorGroup: major,
    majorGroupLabel: SOC_MAJOR_GROUPS.get(major) ?? "Other",
    openings: group.jobs.length,
    indexable: group.jobs.length >= MIN_INDEXABLE_ROLE_JOBS,
    employers: new Set(group.jobs.map((job) => job.employer)).size,
    postingsWithPay: pay.reduce((total, entry) => total + entry.postings, 0),
    pay,
  };
}

/** Each role page's openings by path, so the sitemap can date it by its newest. */
export function jobsByRolePath(
  jobs: readonly BuffaloNowJob[],
): ReadonlyMap<string, readonly BuffaloNowJob[]> {
  return new Map(
    roleGroups(jobs).map((group) => [rolePath(group.title), group.jobs]),
  );
}

/** Every role with a current opening, most openings first. */
export function listJobRoles(projection: {
  data: { jobs: readonly BuffaloNowJob[] };
}): readonly JobRoleSummary[] {
  return roleGroups(projection.data.jobs)
    .map(summarize)
    .sort(
      (left, right) =>
        right.openings - left.openings || left.title.localeCompare(right.title),
    );
}

/**
 * Indexable roles in the same SOC major group, most openings first: nurses
 * lead to pharmacists and respiratory therapists, not to cooks.
 */
export function relatedRoleLinks(
  role: Pick<JobRoleSummary, "slug" | "majorGroup">,
  roles: readonly JobRoleSummary[],
): readonly JobCollectionLink[] {
  return roles
    .filter(
      (candidate) =>
        candidate.indexable &&
        candidate.slug !== role.slug &&
        candidate.majorGroup === role.majorGroup,
    )
    .slice(0, 8)
    .map((candidate) => ({
      href: candidate.path,
      label: candidate.title,
      count: candidate.openings,
    }));
}

export interface PayByRoleRow {
  readonly role: JobRoleSummary;
  readonly pay: PostedPaySummary & {
    readonly medianLow: number;
    readonly medianHigh: number;
  };
}

/**
 * The pay table: one row per role and pay period with at least
 * `MIN_PAY_SAMPLE` postings that list pay, most postings first.
 */
export function payByRole(
  roles: readonly JobRoleSummary[],
): readonly PayByRoleRow[] {
  return roles
    .flatMap((role) =>
      role.pay.flatMap((pay) =>
        pay.medianLow !== null && pay.medianHigh !== null
          ? [
              {
                role,
                pay: {
                  ...pay,
                  medianLow: pay.medianLow,
                  medianHigh: pay.medianHigh,
                },
              },
            ]
          : [],
      ),
    )
    .sort(
      (left, right) =>
        right.pay.postings - left.pay.postings ||
        left.role.title.localeCompare(right.role.title) ||
        left.pay.period.localeCompare(right.pay.period),
    );
}

/** "$27.50" for an hour, "$74,000" for a year. */
export function formatPostedAmount(
  amount: number,
  period: SummarizedPayPeriod,
): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: period === "hour" ? 2 : 0,
    maximumFractionDigits: period === "hour" ? 2 : 0,
  }).format(amount);
}

export const PAY_PERIOD_LABELS: Readonly<Record<SummarizedPayPeriod, string>> =
  {
    hour: "Hourly",
    year: "Yearly",
  };

export interface JobRoles {
  readonly roles: readonly JobRoleSummary[];
  /** The newest source check behind the figures. */
  readonly checkedAt: string;
}

/** The roles open now and when they were last checked: one list for every page and answer. */
export function readJobRoles(projection: BuffaloNowProjection): JobRoles {
  let newestCheck: string | undefined;
  for (const job of projection.data.jobs) {
    if (newestCheck === undefined || job.checkedAt > newestCheck) {
      newestCheck = job.checkedAt;
    }
  }
  return {
    roles: listJobRoles(projection),
    checkedAt: newestCheck ?? projection.generatedAt,
  };
}

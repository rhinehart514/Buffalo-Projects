import { isPlausibleJobPay } from "@/jobs/payPlausibility";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import {
  formatPayRange,
  type HiringAnswer,
  type PostedPayRange,
} from "@/queries/employerCareers";
import type {
  JobCollectionLink,
  JobCollectionProjection,
} from "@/queries/jobCollections";
import { MIN_PAY_SAMPLE } from "@/queries/jobRoles";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/** Employer posting dates, in the seven Buffalo calendar days ending on asOf. */
export function collectionRecentPostings(projection: JobCollectionProjection): {
  readonly recent: number;
  readonly dated: number;
  readonly since: string;
  readonly through: string;
} {
  const through = projection.data.asOf;
  const end = new Date(`${through}T12:00:00Z`);
  const since = new Date(end.getTime() - 6 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  let dated = 0;
  let recent = 0;
  for (const job of projection.data.jobs) {
    if (!job.postedAt || !Number.isFinite(Date.parse(job.postedAt))) {
      continue;
    }
    // Date-only source values already name a calendar day; timestamps need Buffalo time.
    const date = /^\d{4}-\d{2}-\d{2}$/u.test(job.postedAt)
      ? job.postedAt
      : todayIso(new Date(job.postedAt));
    if (date > through) {
      continue;
    }
    dated += 1;
    if (date >= since) {
      recent += 1;
    }
  }
  return { recent, dated, since, through };
}

export function collectionSummary(projection: JobCollectionProjection): string {
  const { jobs, facts } = projection.data;
  const recent = collectionRecentPostings(projection);
  const dates = recent.dated
    ? `${count(recent.recent, "posting is", "postings are")} dated in the last 7 days (${formatBuffaloDate(recent.since, { year: undefined })}–${formatBuffaloDate(recent.through)}).`
    : "Employer posting dates are not available.";
  const missing = jobs.length - recent.dated;
  return `${count(jobs.length, "current opening")} from ${count(facts.employers, "employer")}. ${dates}${recent.dated && missing ? ` ${count(missing, "listing has", "listings have")} no current posting date.` : ""}`;
}

/** Counts in this collection, with links to each employer's regional hiring hub. */
export function collectionEmployerLinks(
  jobs: readonly BuffaloNowJob[],
): readonly JobCollectionLink[] {
  const employers = new Map<string, JobCollectionLink>();
  for (const job of jobs) {
    const current = employers.get(job.employerPath);
    employers.set(job.employerPath, {
      href: job.employerPath,
      label: job.employer,
      count: (current?.count ?? 0) + 1,
    });
  }
  return [...employers.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5);
}

export interface CollectionRolePay extends PostedPayRange {
  readonly role: string;
}

/**
 * Range of bounded USD rates the employers actually post, by occupation and
 * period. Five distinct canonical postings are required within each group.
 * One-sided rates, other units and unknown occupations stay on the job cards.
 */
export function collectionRolePay(
  jobs: readonly BuffaloNowJob[],
): readonly CollectionRolePay[] {
  const groups = new Map<string, { role: string; jobs: BuffaloNowJob[] }>();
  const seenPaths = new Set<string>();
  const seenIds = new Set<string>();
  for (const job of jobs) {
    const pay = job.postedPay;
    const role = job.occupation;
    if (
      seenPaths.has(job.detailPath) ||
      seenIds.has(job.id) ||
      !pay ||
      !role ||
      pay.currency !== "USD" ||
      (pay.period !== "hour" && pay.period !== "year") ||
      pay.min === null ||
      pay.max === null ||
      pay.min > pay.max ||
      !isPlausibleJobPay(pay)
    ) {
      continue;
    }
    seenPaths.add(job.detailPath);
    seenIds.add(job.id);
    const key = `${role.code}:${pay.period}`;
    const group = groups.get(key);
    if (group) {
      group.jobs.push(job);
    } else {
      groups.set(key, { role: role.title, jobs: [job] });
    }
  }
  return [...groups.values()]
    .flatMap(({ role, jobs: postings }) => {
      if (postings.length < MIN_PAY_SAMPLE) {
        return [];
      }
      const pay = postings[0]!.postedPay!;
      return [
        {
          role,
          period: pay.period === "hour" ? ("hour" as const) : ("year" as const),
          min: Math.min(...postings.map((job) => job.postedPay!.min!)),
          max: Math.max(...postings.map((job) => job.postedPay!.max!)),
          listings: postings.length,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.listings - a.listings ||
        a.role.localeCompare(b.role) ||
        a.period.localeCompare(b.period),
    )
    .slice(0, 6);
}

/** Used verbatim by visible Q&A and its FAQPage structured data. */
export function collectionPayAnswer(
  jobs: readonly BuffaloNowJob[],
): string | null {
  const pay = collectionRolePay(jobs);
  return pay.length
    ? `${pay.map((range) => `${range.role}: ${formatPayRange(range)} across ${count(range.listings, "distinct posting")}`).join(". ")}. These are employer-posted pay ranges, not what workers earn. Each group has at least 5 distinct postings with both ends of the range stated in US dollars. Hourly and yearly pay stay separate; no pay is estimated.`
    : null;
}

function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function topHiring(projection: JobCollectionProjection, limit = 3) {
  const counts = new Map<string, number>();
  for (const job of projection.data.jobs) {
    counts.set(job.employer, (counts.get(job.employer) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

/** The occupations with the most openings, by O*NET title. */
function topRoles(projection: JobCollectionProjection, limit = 3) {
  const counts = new Map<string, number>();
  for (const job of projection.data.jobs) {
    const role = job.occupation?.title;
    if (role) {
      counts.set(role, (counts.get(role) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

function listOf(names: readonly string[]): string {
  if (names.length < 2) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * The questions searchers ask about a town or field's jobs, answered from the
 * current listings. `scope` reads after "jobs", e.g. "in Getzville, NY" or
 * "in healthcare in Buffalo". The page shows these exact words, and FAQ
 * structured data repeats them.
 */
export function collectionAnswers(
  projection: JobCollectionProjection,
  scope: string,
  options: {
    /** Also answer which roles are open, by O*NET occupation title. */
    readonly roles?: boolean;
  } = {},
): readonly HiringAnswer[] {
  const { jobs, facts } = projection.data;
  if (!jobs.length) {
    return [];
  }
  const checked = facts.latestCheck
    ? ` Last checked ${formatBuffaloDate(facts.latestCheck)}.`
    : "";
  const top = topHiring(projection);
  const answers: HiringAnswer[] = [
    {
      question: `Who is hiring ${scope}?`,
      answer: `${count(jobs.length, "current opening")} from ${count(facts.employers, "employer")}${
        facts.employers > 1 && top.length > 1
          ? `. The most are at ${listOf(top.map(([employer, openings]) => `${employer} (${openings.toLocaleString("en-US")})`))}`
          : top[0]
            ? `, all at ${top[0][0]}`
            : ""
      }.${checked}`,
    },
  ];
  if (facts.partTime > 0 || facts.fullTime > 0) {
    const other = jobs.length - facts.partTime - facts.fullTime;
    answers.push({
      question: `Are there part-time jobs ${scope}?`,
      answer: `${facts.partTime ? "Yes." : "Not right now."} ${count(facts.partTime, "opening is", "openings are")} labeled part-time and ${count(facts.fullTime, "is", "are")} labeled full-time${other ? `; ${count(other, "listing is", "listings are")} not labeled full-time or part-time` : ""}.`,
    });
  }
  const pay = collectionPayAnswer(jobs);
  if (pay) {
    answers.push({
      question: `What pay ranges do employers post for common roles ${scope}?`,
      answer: pay,
    });
  }
  const roles = options.roles ? topRoles(projection) : [];
  if (roles.length && (roles[0]?.[1] ?? 0) >= 2) {
    answers.push({
      question: `What kinds of jobs are open ${scope}?`,
      answer: `The most common roles are ${listOf(roles.map(([role, openings]) => `${role} (${openings.toLocaleString("en-US")})`))}.`,
    });
  }
  answers.push({
    question: "How do I apply?",
    answer: COLLECTION_APPLICATION_ANSWER,
  });
  return answers;
}

export const COLLECTION_APPLICATION_ANSWER =
  "Pick an opening below and choose Apply at source. The application happens on the employer's own hiring site.";

import type { BuffaloNowJob } from "./buffaloNow";

import {
  formatPayRange,
  postedPayRanges,
  type HiringAnswer,
} from "@/queries/employerCareers";
import type { JobCollectionProjection } from "@/queries/jobCollections";
import { formatBuffaloDate } from "@/time/buffaloDate";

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
    const unstated = jobs.length - facts.partTime - facts.fullTime;
    answers.push({
      question: `Are there part-time jobs ${scope}?`,
      answer: facts.partTime
        ? `Yes. ${count(facts.partTime, "opening is", "openings are")} part-time and ${count(facts.fullTime, "is", "are")} full-time${unstated ? `; ${count(unstated, "listing doesn't", "listings don't")} say` : ""}.`
        : `Not right now. ${count(facts.fullTime, "opening is", "openings are")} full-time${unstated ? `, and ${count(unstated, "listing doesn't", "listings don't")} say` : ""}.`,
    });
  }
  const payAnswer = collectionPayAnswer(jobs, facts.listingsWithPay);
  if (payAnswer) {
    answers.push({
      question: `How much do jobs ${scope} pay?`,
      answer: payAnswer,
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

export function collectionPayAnswer(
  jobs: readonly BuffaloNowJob[],
  listingsWithPay: number,
): string | null {
  const pay = postedPayRanges(jobs);
  return pay.length
    ? `${listingsWithPay.toLocaleString("en-US")} of ${count(jobs.length, "listing")} post pay. ${pay
        .map(
          (range) =>
            `${range.period === "hour" ? "Hourly roles" : "Salaried roles"} post ${formatPayRange(range)}`,
        )
        .join(
          ". ",
        )}. Pay shown is the employer's own posted range, never an estimate.`
    : null;
}

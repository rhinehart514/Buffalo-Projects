import type { BuffaloNowJob } from "./buffaloNow";
import {
  formatPostedAmount,
  listJobRoles,
  type JobRoleSummary,
  type PostedPaySummary,
} from "./jobRoles";

import { counted } from "@/lib/counted";

/** Fewer kinds of work than this and the list of openings already says it. */
const MIN_ROLES = 4;
/** One opening is that opening's pay, not what a kind of work pays. */
const MIN_OPENINGS = 2;
const MAX_ROLES = 12;

export interface EmployerRoleRow {
  readonly role: JobRoleSummary;
  /** The employer's own posted pay, "$43.04–$59.72/hr"; null when it posts none. */
  readonly pay: string | null;
}

function payLabel(pay: PostedPaySummary): string {
  const low = formatPostedAmount(pay.low, pay.period);
  const high = formatPostedAmount(pay.high, pay.period);
  return `${low === high ? low : `${low}–${high}`}${pay.period === "hour" ? "/hr" : "/yr"}`;
}

/**
 * The work one employer is hiring for, most openings first, with the lowest
 * and highest pay it posts for each. Its own careers site lists openings one
 * at a time and says neither. Empty when there is too little to sum up.
 */
export function employerRoles(
  jobs: readonly BuffaloNowJob[],
): readonly EmployerRoleRow[] {
  const rows = listJobRoles({ data: { jobs } })
    .filter((role) => role.openings >= MIN_OPENINGS)
    .slice(0, MAX_ROLES)
    .map((role) => {
      // The period most of its postings use; the two are never mixed.
      const [pay] = [...role.pay].sort(
        (left, right) => right.postings - left.postings,
      );
      return { role, pay: pay ? payLabel(pay) : null };
    });
  return rows.length >= MIN_ROLES ? rows : [];
}

/** "Production Workers, All Other" is a government label, not plain words. */
const PLAIN_TITLE = /^[^,/]{1,40}$/u;

/**
 * "Kaleida Health has 583 openings, including Registered Nurses (75), …": what
 * search shows under the page's name. Null when there is too little to sum up.
 */
export function employerRolesSentence(
  name: string,
  jobs: readonly BuffaloNowJob[],
): string | null {
  const rows = employerRoles(jobs);
  const [first, second, third] = rows
    .filter(({ role }) => PLAIN_TITLE.test(role.title))
    .map(({ role }) => `${role.title} (${role.openings})`);
  if (!first || !second) {
    return null;
  }
  const named = third
    ? `${first}, ${second} and ${third}`
    : `${first} and ${second}`;
  const pay = rows.some((row) => row.pay) ? " See the pay it posts." : "";
  return `${name} has ${counted(jobs.length, "opening")}, including ${named}.${pay}`;
}

import type { JobsShow } from "@/jobs/jobsAddress";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { JOB_FILTERS } from "@/queries/jobFacets";

// The chips on /jobs narrow the list in the address (?show=), in one
// chip's word. "With pay" is the one a seeker asks for most. New this week
// is not here: it needs the first-seen ledger, so JobsIndex adds it.
export const JOB_SHOWS = [
  ["full-time", "Full-time", JOB_FILTERS["full-time"]],
  ["part-time", "Part-time", JOB_FILTERS["part-time"]],
  ["remote", "Remote", JOB_FILTERS.remote],
  ["no-degree", "No degree", JOB_FILTERS["no-degree"]],
  ["internships", "Internships", JOB_FILTERS.internships],
  ["pay", "With pay", (job: BuffaloNowJob) => Boolean(job.pay)],
] as const satisfies readonly (readonly [
  Exclude<JobsShow, "new">,
  string,
  (job: BuffaloNowJob) => boolean,
])[];

/**
 * The chips an opening belongs to, space-separated, so a row can leave the
 * list the moment a chip is pressed, before the narrowed list arrives.
 */
export function jobShowTags(jobs: readonly BuffaloNowJob[]): string {
  return JOB_SHOWS.filter(([, , matches]) => jobs.some(matches))
    .map(([key]) => key)
    .join(" ");
}

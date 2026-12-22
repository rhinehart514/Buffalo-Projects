import type { JobsShow } from "@/jobs/jobsAddress";
import type { BuffaloNowJob } from "@/queries/buffaloNow";
import { JOB_FACETS } from "@/queries/jobFacets";

// The chips on /jobs narrow the list in the address (?show=), the same
// filters as the /jobs/* pages they mirror, in a chip's word rather than the
// page's heading. "With pay" is the one a seeker asks for most. New this week
// is not here: it needs the first-seen ledger, so JobsIndex adds it.
export const JOB_SHOWS = [
  ["full-time", "Full-time", JOB_FACETS["full-time"].matches],
  ["part-time", "Part-time", JOB_FACETS["part-time"].matches],
  ["remote", "Remote", JOB_FACETS.remote.matches],
  ["no-degree", "No degree", JOB_FACETS["no-degree"].matches],
  ["internships", "Internships", JOB_FACETS.internships.matches],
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

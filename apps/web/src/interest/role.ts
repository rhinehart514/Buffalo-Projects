import type { Interest, InterestRole, InterestTarget } from "./contracts";

import type { JobsSnapshot } from "@/jobs/organizationRecord";
import { findKnownJob } from "@/jobs/publicIndex";
import { employerName } from "@/jobs/publicPresentation";

/** The role a job interest's id names, as its posting says it; null once it isn't held. */
export function roleOfJob(
  id: InterestTarget["id"],
  jobs: JobsSnapshot,
  now: Date,
): InterestRole | null {
  const job = findKnownJob(id, now, jobs);
  return job?.title ? { title: job.title, employer: employerName(job) } : null;
}

/**
 * The role an interest is about. One kept before roles were stored has only
 * the label its page wrote, "Title at Employer".
 */
export function interestRole(
  interest: Pick<Interest, "label" | "role">,
): InterestRole | null {
  if (interest.role) {
    return interest.role;
  }
  const at = interest.label.lastIndexOf(" at ");
  const title = interest.label.slice(0, Math.max(at, 0)).trim();
  const employer = interest.label.slice(at + 4).trim();
  return title && employer ? { title, employer } : null;
}

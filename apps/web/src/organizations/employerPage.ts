/**
 * Two pages covered the same employer: its Organization page and the jobs
 * collection at /jobs/employer/{slug}, keyed by different identities. The
 * collection folds into the Organization page only when nothing is lost:
 * the Organization page is indexable and lists every opening the collection
 * does. Client-safe and pure.
 */

import { isIndexableOrganization } from "./search";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";

export function employerPageFolds(
  employerJobs: readonly { readonly detailPath: string }[],
  organization: Omit<Parameters<typeof isIndexableOrganization>[0], "jobs"> & {
    readonly jobs: readonly Pick<
      OrganizationPublicProjectionV1["jobs"][number],
      "href"
    >[];
  },
): boolean {
  if (employerJobs.length === 0 || !isIndexableOrganization(organization)) {
    return false;
  }
  const listed = new Set(organization.jobs.map((job) => job.href));
  return employerJobs.every((job) => listed.has(job.detailPath));
}

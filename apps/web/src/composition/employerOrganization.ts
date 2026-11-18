import "server-only";

import { findComposedOrganization } from "./runtime";

import { employerPageFolds } from "@/organizations/employerPage";
import { jobOrganizationId } from "@/organizations/jobOrganizations";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

/** The openings an employer's jobs collection lists. */
export function employerCollectionJobs(employerPath: string) {
  return getBuffaloNowProjection().data.jobs.filter(
    (job) => job.employerPath === employerPath,
  );
}

/**
 * Where /jobs/employer/{slug} goes instead, when its employer resolves to one
 * Organization by identity and that Organization's page lists every opening
 * the collection does. Null leaves the collection page as it is.
 */
export async function organizationPathForEmployer(
  slug: string,
): Promise<string | null> {
  const jobs = employerCollectionJobs(`/jobs/employer/${slug}`);
  const employer = jobs[0]?.employer;
  if (!employer) {
    return null;
  }
  const found = await findComposedOrganization(
    jobOrganizationId(employer),
  ).catch(() => null);
  if (
    !found ||
    // The same identity, not merely a page reachable from that name.
    jobOrganizationId(found.projection.organization.displayName) !==
      jobOrganizationId(employer) ||
    !employerPageFolds(jobs, found.projection)
  ) {
    return null;
  }
  return `/organizations/${encodeURIComponent(found.projection.organization.slug)}`;
}

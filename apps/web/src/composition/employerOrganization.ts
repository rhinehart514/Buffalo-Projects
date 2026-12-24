import "server-only";

import { findComposedOrganization } from "./objects";

import { jobOrganizationId } from "@/jobs/jobOrganizations";
import { employerJobsPath, organizationPath } from "@/lib/pagePaths";
import { employerPageFolds } from "@/organizations/employerPage";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";

/** The openings an employer's jobs collection lists. */
export async function employerCollectionJobs(employerPath: string) {
  return (await readBuffaloNowProjection()).data.jobs.filter(
    (job) => job.employerPath === employerPath,
  );
}

/** The two reads the link needs, narrowed to the fields it uses. */
export interface EmployerOrganizationReads {
  readonly jobs: (
    employerPath: string,
  ) => Promise<
    readonly { readonly employer: string; readonly detailPath: string }[]
  >;
  readonly find: (idOrSlug: string) => Promise<{
    readonly projection: Parameters<typeof employerPageFolds>[1] & {
      readonly organization: {
        readonly displayName: string;
        readonly slug: string;
      };
    };
  } | null>;
}

/**
 * Where /jobs/employer/{slug} goes instead, when its employer resolves to one
 * Organization by identity and that Organization's page lists every opening
 * the collection does. Null leaves the collection page as it is.
 */
export async function organizationPathForEmployer(
  slug: string,
  reads: EmployerOrganizationReads = {
    jobs: employerCollectionJobs,
    find: findComposedOrganization,
  },
): Promise<string | null> {
  const jobs = await reads.jobs(employerJobsPath(slug));
  const employer = jobs[0]?.employer;
  if (!employer) {
    return null;
  }
  const found = await reads.find(jobOrganizationId(employer)).catch(() => null);
  if (
    !found ||
    // The same identity, not merely a page reachable from that name.
    jobOrganizationId(found.projection.organization.displayName) !==
      jobOrganizationId(employer) ||
    !employerPageFolds(jobs, found.projection)
  ) {
    return null;
  }
  return organizationPath(found.projection.organization.slug);
}

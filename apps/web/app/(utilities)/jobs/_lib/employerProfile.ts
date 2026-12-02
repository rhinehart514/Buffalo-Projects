import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { jobImageOrganizationKey } from "@/jobs/sourceImages";
import { isEmployerOwnTier } from "@/jobs/sourceTier";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { organizationMark } from "@/organizations/marks";

/**
 * An absolute URL to the employer's own logo, for JobPosting
 * `hiringOrganization.logo`: the same mark the page shows (organizations/
 * marks.ts), null when we hold none. Matched on the employer, never the
 * source, so a board's logo never stands in for an employer listed on it.
 */
export function employerLogoUrl(employer: string): string | null {
  const mark = organizationMark(employer);
  return mark ? `${SITE_URL}${mark.src}` : null;
}

/**
 * The employer's own site for `hiringOrganization.sameAs`: the website on its
 * organization record, else the careers page of a source the employer runs
 * itself. A job board's page is not the employer's.
 */
export function employerSameAs(
  job: Pick<PublishedJob, "employer" | "source" | "sourceTier">,
  canonicalWebsite: string | null | undefined,
): string | null {
  if (canonicalWebsite) {
    return canonicalWebsite;
  }
  const { organization, careersUrl, sourceUrl } = job.source;
  const ownSource =
    isEmployerOwnTier(job.sourceTier) &&
    Boolean(job.employer && organization) &&
    jobImageOrganizationKey(job.employer!) ===
      jobImageOrganizationKey(organization!);
  return ownSource ? (careersUrl ?? sourceUrl ?? null) : null;
}

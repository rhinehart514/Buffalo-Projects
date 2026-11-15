import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { jobImageOrganizationKey } from "@/jobs/sourceImages";
import { isEmployerOwnTier } from "@/jobs/sourceTier";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";

// Audited images of the employer's own mark. An ATS vendor's logo or a
// careers-page photo is not the employer's logo.
const LOGO_KIND = /(?:^|-)(?:logo|wordmark|mark)$/u;
const LOGOS = new Map(
  JOB_SOURCE_IMAGES.filter(
    (image) => LOGO_KIND.test(image.kind) && !image.kind.startsWith("ats-"),
  ).map((image) => [
    jobImageOrganizationKey(image.organization),
    image.localPath,
  ]),
);

/**
 * An absolute URL to the employer's own logo, for JobPosting
 * `hiringOrganization.logo`; null when none was audited. Matched on the
 * employer, never the source, so a board's logo never stands in for an
 * employer listed on it.
 */
export function employerLogoUrl(employer: string): string | null {
  const path = LOGOS.get(jobImageOrganizationKey(employer));
  return path ? `${SITE_URL}${path}` : null;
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

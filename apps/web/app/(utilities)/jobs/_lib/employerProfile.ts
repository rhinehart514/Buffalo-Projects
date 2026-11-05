import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";

/** "Rich Products Corporation" and "Rich Products" name one employer. */
function employerKey(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\b(?:corporation|corp|incorporated|inc|company|co|llc|ltd)$/u, "")
    .trim();
}

// Audited images of the employer's own mark. An ATS vendor's logo or a
// careers-page photo is not the employer's logo.
const LOGO_KIND = /(?:^|-)(?:logo|wordmark|mark)$/u;
const LOGOS = new Map(
  JOB_SOURCE_IMAGES.filter(
    (image) => LOGO_KIND.test(image.kind) && !image.kind.startsWith("ats-"),
  ).map((image) => [employerKey(image.organization), image.localPath]),
);

/**
 * An absolute URL to the employer's own logo, for JobPosting
 * `hiringOrganization.logo`; null when none was audited. Matched on the
 * employer, never the source, so a board's logo never stands in for an
 * employer listed on it.
 */
export function employerLogoUrl(employer: string): string | null {
  const path = LOGOS.get(employerKey(employer));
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
    job.sourceTier === "canonical-employer" &&
    Boolean(job.employer && organization) &&
    employerKey(job.employer!) === employerKey(organization!);
  return ownSource ? (careersUrl ?? sourceUrl ?? null) : null;
}

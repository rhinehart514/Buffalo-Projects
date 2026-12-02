import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import { VERIFIED_JOB_BRAND_BY_EMPLOYER } from "@/data/jobBrands";
import { ORGANIZATION_MARKS } from "@/data/organizationMarks";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { jobImageOrganizationKey } from "@/jobs/sourceImages";

/** An organization's logo, cached on our origin from its own public pages. */
export interface OrganizationMark {
  /** Our own path to the cached file. */
  readonly src: string;
  /** The organization's page the logo was read from. */
  readonly sourceUrl: string;
}

// The organization's own logo, wordmark, site icon or brand graphic. An ATS
// vendor's logo, a job board's masthead and a careers-page photo are not.
const LOGO_KIND = /(?:logo|mark|favicon|icon|brand)/u;

// The mark each organization's own homepage declares
// (scripts/fetch-organization-marks.ts).
const HOMEPAGE_MARK_BY_ORGANIZATION = new Map<string, OrganizationMark>(
  Object.entries(ORGANIZATION_MARKS).map(([name, mark]) => [
    jobImageOrganizationKey(name),
    { src: mark.file, sourceUrl: mark.sourceUrl },
  ]),
);

const MARK_BY_ORGANIZATION = new Map<string, OrganizationMark>();
for (const image of JOB_SOURCE_IMAGES) {
  const key = jobImageOrganizationKey(image.organization);
  if (
    key &&
    LOGO_KIND.test(image.kind) &&
    !image.kind.startsWith("ats-") &&
    !MARK_BY_ORGANIZATION.has(key)
  ) {
    MARK_BY_ORGANIZATION.set(key, {
      src: image.localPath,
      sourceUrl: image.imageSourceUrl,
    });
  }
}

/**
 * The logo we hold for an organization, by the name it goes by (or any of
 * its other names): a verified brand mark first, then the logo its own
 * homepage declares, then the logo read from its own careers pages. Matched
 * on the name, never on the listing source, so a job board's logo never
 * stands in for an employer listed on it. An employer who opted out gets
 * none. Null shows its letters.
 */
export function organizationMark(
  name: string,
  aliases: readonly string[] = [],
): OrganizationMark | null {
  const names = [name, ...aliases];
  if (names.some((each) => isEmployerNameOptedOut(each))) {
    return null;
  }
  for (const each of names) {
    const verified = VERIFIED_JOB_BRAND_BY_EMPLOYER.get(each);
    if (verified) {
      return {
        src: verified.marker.localPath,
        sourceUrl: verified.marker.sourceUrl,
      };
    }
  }
  for (const marks of [HOMEPAGE_MARK_BY_ORGANIZATION, MARK_BY_ORGANIZATION]) {
    for (const each of names) {
      const mark = marks.get(jobImageOrganizationKey(each));
      if (mark) {
        return mark;
      }
    }
  }
  return null;
}

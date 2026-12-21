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

/**
 * Homepages of organizations based in the eight WNY counties. A verified email
 * on one of these takes that organization's page with no review
 * (claimDoor.ts). Everyone else is reviewed: a chain's domain covers thousands
 * of people elsewhere, even one based here (Tops, Delaware North), and a name
 * can mislead (Buffalo Construction is in Louisville). Add a site only once
 * its own pages say it is based here.
 */
const LOCAL_HOMEPAGES: ReadonlySet<string> = new Set([
  "43north.org",
  "716coffee.club",
  "aspirewny.org",
  "bnmc.org",
  "buffalocitymission.org",
  "buffalogamespace.com",
  "buffaloprojects.com",
  "buffalopumps.com",
  "calspan.com",
  "centivo.com",
  "chsbuffalo.org",
  "cubrc.org",
  "feedmorewny.org",
  "gateway-longview.org",
  "graham-mfg.com",
  "holimont.com",
  "independenthealth.com",
  "infotechwny.com",
  "kaleidahealth.org",
  "launchny.org",
  "legalaidbuffalo.org",
  "people-inc.org",
  "perrysicecream.com",
  "senecacasinos.com",
  "staffbuffalo.com",
  "stbcbeer.com",
  "takeform.net",
  "tapecon.com",
  "techbuffalo.org",
  "thepartnership.org",
  "tronconisegarra.com",
  "uwbec.org",
  "wkbw.com",
  "wny48.com",
  "wnylc.com",
]);

/**
 * The same, for local employers whose homepage gave us no logo, by the name we
 * list them under. Checked by hand on 2026-12-21: each site says its main
 * office is in the eight counties.
 */
const LOCAL_HOMEPAGE_BY_NAME = new Map(
  Object.entries({
    "Buffalo Toronto Public Media": "https://www.btpm.org/",
    "Catholic Charities of Buffalo": "https://ccwny.org/",
    "Dimar Manufacturing": "https://www.dimarmfg.com/",
    "Ferguson Electric": "https://www.fergusonelectric.com/",
    "GTI Fabrication": "https://www.gtifabrication.com/",
    "Hospice & Palliative Care Buffalo": "https://www.hospicebuffalo.com/",
    "Jericho Road Community Health Center": "https://jrchc.org/",
    "Medical Health Associates of Western New York": "https://mhawny.com/",
    "New Directions Youth & Family Services": "https://www.fosteringgood.org/",
    "New View Alliance": "https://www.newviewalliance.org/",
    Ognomy: "https://www.ognomy.com/",
    "P&A Administrative Services": "https://www.padmin.com/",
    Peeva: "https://peeva.co/",
    "Resurgence Brewing Company": "https://www.resurgencebrewing.com/",
    "Sonwil Distribution Center": "https://www.sonwil.com/",
    Strayos: "https://www.strayos.com/",
    "TCC Health": "https://www.tcchealth.org/",
    Viridi: "https://viridiparente.com/",
    Woodmark: "https://www.woodmarkpharmacy.com/",
  }).map(([name, homepage]) => [jobImageOrganizationKey(name), homepage]),
);

/**
 * A local organization's own homepage, or null. Only a page that said it is
 * this organization is held (scripts/fetch-organization-marks.ts), so a
 * careers page, job board or logo source never stands in for it.
 */
export function organizationHomepage(names: readonly string[]): string | null {
  if (names.some((each) => isEmployerNameOptedOut(each))) {
    return null;
  }
  for (const each of names) {
    const key = jobImageOrganizationKey(each);
    const checked = LOCAL_HOMEPAGE_BY_NAME.get(key);
    if (checked) {
      return checked;
    }
    const mark = HOMEPAGE_MARK_BY_ORGANIZATION.get(key);
    if (mark) {
      const homepage = new URL("/", mark.sourceUrl);
      return LOCAL_HOMEPAGES.has(homepage.hostname.replace(/^www\./u, ""))
        ? homepage.href
        : null;
    }
  }
  return null;
}

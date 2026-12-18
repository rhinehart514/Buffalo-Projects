import { collectAdpWorkforceNowJobsResult } from "./collectors/adp";
import { collectCivicPlusJobsResult } from "./collectors/civicplus";
import { collectTargetJobsResult } from "./collectors/corporateJobSearch";
import { collectCrelateJobsResult } from "./collectors/crelate";
import { collectDirectEmployersJobsResult } from "./collectors/directEmployers";
import { collectEightfoldJobsResult } from "./collectors/eightfold";
import { collectErieCountyJobsResult } from "./collectors/erieCounty";
import { collectExtraSpaceJobsResult } from "./collectors/extraSpace";
import { collectFindlyJobsResult } from "./collectors/findly";
import { collectGreenhouseJobsResult } from "./collectors/greenhouse";
import {
  collectIcimsCareerSiteJobsResult,
  collectIcimsPortalJobsResult,
} from "./collectors/icims";
import { collectInforLandmarkJobsResult } from "./collectors/infor";
import { collectIsolvedHireJobsResult } from "./collectors/isolved";
import { collectJsonLdJobsResult } from "./collectors/jsonld";
import { collectJsonLdSitemapJobsResult } from "./collectors/jsonldSitemap";
import { collectLeverJobsResult } from "./collectors/lever";
import { collectLoxoJobsResult } from "./collectors/loxo";
import { collectMyCivilServiceJobsResult } from "./collectors/mycivilservice";
import { collectNftaJobsResult } from "./collectors/nfta";
import { collectParadoxJobsResult } from "./collectors/paradox";
import { collectPaylocityJobsResult } from "./collectors/paylocity";
import { collectPeopleAdminAtomJobsResult } from "./collectors/peopleadmin";
import { collectPhenomJobsResult } from "./collectors/phenom";
import { collectPinpointJobsResult } from "./collectors/pinpoint";
import { collectRecruitFrontJobsResult } from "./collectors/recruitfront";
import { collectSchoolSpringJobsResult } from "./collectors/schoolspring";
import { collectStateJobsNyJobsResult } from "./collectors/statejobsny";
import { collectSuccessFactorsRssJobsResult } from "./collectors/successfactors";
import { collectTalentBrewJobsResult } from "./collectors/talentbrew";
import { collectUkgRecruitingJobsResult } from "./collectors/ukg";
import { collectWordPressRestJobsResult } from "./collectors/wordpress";
import { collectWorkdayJobsResult } from "./collectors/workday";
import { isWnyLocationText } from "./geography";
import type { CompensationProvenance } from "./schema";

import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

export const JOB_COLLECTORS = {
  "pinpoint-postings-json": (
    config: Parameters<typeof collectPinpointJobsResult>[0],
    options: CollectorFetchOptions,
  ) =>
    collectPinpointJobsResult(
      {
        ...config,
        listingInScope: (location) =>
          Boolean(
            location &&
            /,\s*(?:NY|New York)\b/i.test(location) &&
            isWnyLocationText(location),
          ),
      },
      options,
    ),
  "crelate-rss": collectCrelateJobsResult,
  "workday-cxs": collectWorkdayJobsResult,
  "greenhouse-board-api": collectGreenhouseJobsResult,
  "extra-space-careers": collectExtraSpaceJobsResult,
  "direct-employers": collectDirectEmployersJobsResult,
  "loxo-board": collectLoxoJobsResult,
  "lever-postings-api": collectLeverJobsResult,
  "successfactors-rss": collectSuccessFactorsRssJobsResult,
  "peopleadmin-atom": collectPeopleAdminAtomJobsResult,
  "wordpress-rest": collectWordPressRestJobsResult,
  "ukg-pro-recruiting": collectUkgRecruitingJobsResult,
  "icims-portal": collectIcimsPortalJobsResult,
  "icims-career-site": collectIcimsCareerSiteJobsResult,
  "findly-search-api": collectFindlyJobsResult,
  "statejobsny-vacancy-table": collectStateJobsNyJobsResult,
  "recruitfront-board": collectRecruitFrontJobsResult,
  "infor-landmark-jobs": collectInforLandmarkJobsResult,
  "paylocity-board": collectPaylocityJobsResult,
  jsonld: collectJsonLdJobsResult,
  // Added 2026-11-17 (jobs/source-depth): SMB, school and local-government boards.
  "adp-workforce-now": collectAdpWorkforceNowJobsResult,
  "isolved-hire-sitemap": collectIsolvedHireJobsResult,
  "schoolspring-board": collectSchoolSpringJobsResult,
  "civicplus-jobs": collectCivicPlusJobsResult,
  "mycivilservice-portal": collectMyCivilServiceJobsResult,
  // Added 2026-11-18: employer career sites that front a Workday board the
  // collector can no longer read (Cloudflare bot challenge since 11/16).
  "phenom-career-site": collectPhenomJobsResult,
  "eightfold-career-site": collectEightfoldJobsResult,
  "talentbrew-location-pages": collectTalentBrewJobsResult,
  "target-job-search": collectTargetJobsResult,
  "jsonld-sitemap": collectJsonLdSitemapJobsResult,
  "paradox-career-site": collectParadoxJobsResult,
  // Added 2026-11-19: public employers whose own sites list their postings.
  "nfta-job-notices": collectNftaJobsResult,
  "erie-county-job-postings": collectErieCountyJobsResult,
};

/**
 * Where each collector's pay comes from, for pay whose record states no
 * provenance of its own. `disclosed`: the employer's own hiring system or
 * site, so the pay is the employer's. `estimated`: a board's estimate.
 * `unknown`: a board that republishes others' postings; its pay keeps its
 * words but never shows as employer pay unless a record says so. A collector
 * missing here fails `collectorPayProvenance.test.ts`; undeclared pay is never
 * the employer's (`normalizeCompensation`).
 */
export const COLLECTOR_PAY_PROVENANCE = {
  "pinpoint-postings-json": "disclosed",
  // Staffing agencies' own boards: the agency is the employer of record and
  // posts the rate it pays.
  "crelate-rss": "disclosed",
  "workday-cxs": "disclosed",
  "greenhouse-board-api": "disclosed",
  "lever-postings-api": "disclosed",
  "successfactors-rss": "disclosed",
  "peopleadmin-atom": "disclosed",
  "wordpress-rest": "disclosed",
  "ukg-pro-recruiting": "disclosed",
  "icims-portal": "disclosed",
  "icims-career-site": "disclosed",
  "findly-search-api": "disclosed",
  "statejobsny-vacancy-table": "disclosed",
  "recruitfront-board": "disclosed",
  "infor-landmark-jobs": "disclosed",
  "paylocity-board": "disclosed",
  jsonld: "disclosed",
  "adp-workforce-now": "disclosed",
  "isolved-hire-sitemap": "disclosed",
  // Districts post their own openings and pay scales on SchoolSpring.
  "schoolspring-board": "disclosed",
  "civicplus-jobs": "disclosed",
  "mycivilservice-portal": "disclosed",
  "phenom-career-site": "disclosed",
  "eightfold-career-site": "disclosed",
  "talentbrew-location-pages": "disclosed",
  "target-job-search": "disclosed",
  "jsonld-sitemap": "disclosed",
  "paradox-career-site": "disclosed",
  "nfta-job-notices": "disclosed",
  "erie-county-job-postings": "disclosed",
  // 43North's portfolio board republishes employers' postings; a range is
  // the employer's only when the board flags it (`consider.ts` sets it).
  consider: "unknown",
} as const satisfies Record<
  keyof typeof JOB_COLLECTORS | "consider",
  CompensationProvenance
>;

export type PayProvenanceAdapter = keyof typeof COLLECTOR_PAY_PROVENANCE;

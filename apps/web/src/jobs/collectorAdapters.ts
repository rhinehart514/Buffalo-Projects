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

import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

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

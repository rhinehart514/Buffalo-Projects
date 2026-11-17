import { collectAdpWorkforceNowJobsResult } from "./collectors/adp";
import { collectCivicPlusJobsResult } from "./collectors/civicplus";
import { collectCrelateJobsResult } from "./collectors/crelate";
import { collectFindlyJobsResult } from "./collectors/findly";
import { collectGreenhouseJobsResult } from "./collectors/greenhouse";
import { collectHaleyJobsResult } from "./collectors/haley";
import {
  collectIcimsCareerSiteJobsResult,
  collectIcimsPortalJobsResult,
} from "./collectors/icims";
import { collectInforLandmarkJobsResult } from "./collectors/infor";
import { collectIsolvedHireJobsResult } from "./collectors/isolved";
import { collectJsonLdJobsResult } from "./collectors/jsonld";
import { collectLeverJobsResult } from "./collectors/lever";
import { collectMyCivilServiceJobsResult } from "./collectors/mycivilservice";
import { collectPaylocityJobsResult } from "./collectors/paylocity";
import { collectPeopleAdminAtomJobsResult } from "./collectors/peopleadmin";
import { collectPinpointJobsResult } from "./collectors/pinpoint";
import { collectRecruitFrontJobsResult } from "./collectors/recruitfront";
import { collectSchoolSpringJobsResult } from "./collectors/schoolspring";
import { collectStateJobsNyJobsResult } from "./collectors/statejobsny";
import { collectSuccessFactorsRssJobsResult } from "./collectors/successfactors";
import { collectUkgRecruitingJobsResult } from "./collectors/ukg";
import { collectWordPressRestJobsResult } from "./collectors/wordpress";
import { collectWorkableJobsResult } from "./collectors/workable";
import { collectWorkdayJobsResult } from "./collectors/workday";
import { isWnyLocationText } from "./geography";

import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

export const JOB_COLLECTORS = {
  "haley-rss": collectHaleyJobsResult,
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
  "workable-xml-stream": collectWorkableJobsResult,
  "crelate-rss": collectCrelateJobsResult,
  "workday-cxs": collectWorkdayJobsResult,
  "greenhouse-board-api": collectGreenhouseJobsResult,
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
};

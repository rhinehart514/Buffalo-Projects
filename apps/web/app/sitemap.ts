import type { MetadataRoute } from "next";

import { publicPage as aboutPage } from "./(public)/about/publicPage";
import { publicPage as chatgptPage } from "./(public)/chatgpt/publicPage";
import {
  cohortIndexPages,
  cohortPublicPages,
} from "./(public)/cohorts/publicPages";
import { dataPublicPage } from "./(public)/data/jobs/publicPage";
import { publicPage as developersPage } from "./(public)/developers/publicPage";
import { guidePublicPages } from "./(public)/guides/publicPages";
import { publicPage as privacyPage } from "./(public)/legal/privacy/publicPage";
import { publicPage as termsPage } from "./(public)/legal/terms/publicPage";
import { publicPage as methodologyPage } from "./(public)/methodology/jobs-and-events/publicPage";
import { shippedIndexPage } from "./(public)/shipped/publicPage";
import {
  spaceIndexPage,
  spacePublicPages,
} from "./(public)/spaces/publicPages";
import { publicPage as visionPage } from "./(public)/vision/publicPage";
import { newThisWeekPage } from "./(utilities)/new-this-week/publicPage";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { mapIndexPage } from "@/composition/publicMapPages";
import { eventIndexPage, eventPublicPages } from "@/events/publicPages";
import { jobIndexPage, jobPublicPages } from "@/jobs/publicPages";
import { getPublicJobs } from "@/jobs/read";
import { sitemapEntries, type PublicPageDescriptor } from "@/lib/publicPages";
import {
  organizationIndexPage,
  organizationPublicPages,
} from "@/organizations/publicPages";
import { builderPublicPages } from "@/profile/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listEmployerLocationPages } from "@/queries/employerCareers";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { listIndexableJobFacetPages } from "@/queries/jobFacets";
import { listJobRoles, payByRole } from "@/queries/jobRoles";
import { reportPublicPages } from "@/reports/publicPages";

export const revalidate = 3600;

function staticPublicPages(): PublicPageDescriptor[] {
  const [openCohort, weeklyNight, whyNight] = cohortIndexPages();
  const [reports, jobsReport] = reportPublicPages();
  return [
    mapIndexPage(),
    eventIndexPage(),
    jobIndexPage(),
    newThisWeekPage(),
    organizationIndexPage(),
    spaceIndexPage,
    openCohort!,
    shippedIndexPage(),
    visionPage,
    weeklyNight!,
    whyNight!,
    ...guidePublicPages(),
    aboutPage,
    chatgptPage,
    methodologyPage,
    dataPublicPage(),
    developersPage,
    reports!,
    jobsReport!,
    termsPage,
    privacyPage,
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Events are synchronized before any guide or index descriptors read them.
  const events = await eventPublicPages();
  const [cohorts, organizations, spaces, builders] = await Promise.all([
    cohortPublicPages(),
    organizationPublicPages(),
    spacePublicPages(),
    builderPublicPages(),
  ]);
  const projection = getBuffaloNowProjection();
  const roles = listJobRoles(projection);
  return sitemapEntries([
    ...staticPublicPages(),
    ...reportPublicPages().slice(2),
    ...cohorts,
    ...organizations,
    ...spaces,
    ...builders,
    ...jobPublicPages({
      employerLocations: listEmployerLocationPages(projection),
      entryLevelItTotal: getEntryLevelItJobs(
        getPublicJobs(),
        FIRST_SEEN_LEDGER.jobs,
      ).total,
      roles,
      hasPayByRole:
        payByRole(roles.filter((role) => role.indexable)).length > 0,
      facets: listIndexableJobFacetPages(projection),
    }),
    ...events,
  ]);
}

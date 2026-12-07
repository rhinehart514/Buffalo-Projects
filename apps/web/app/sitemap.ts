import type { MetadataRoute } from "next";

import { publicPage as aboutPage } from "./(public)/about/publicPage";
import { publicPage as betaPage } from "./(public)/beta/publicPage";
import { publicPage as chatgptPage } from "./(public)/chatgpt/publicPage";
import { publicPage as checkPage } from "./(public)/check/publicPage";
import {
  cohortIndexPages,
  cohortPublicPages,
} from "./(public)/cohorts/publicPages";
import { citationKitPublicPages } from "./(public)/data/jobs/cite/publicPage";
import { dataPublicPage } from "./(public)/data/jobs/publicPage";
import { publicPage as developersPage } from "./(public)/developers/publicPage";
import { fundingPublicPages } from "./(public)/funding/publicPage";
import { guidePublicPages } from "./(public)/guides/publicPages";
import { publicPage as privacyPage } from "./(public)/legal/privacy/publicPage";
import { publicPage as termsPage } from "./(public)/legal/terms/publicPage";
import { publicPage as methodologyPage } from "./(public)/methodology/jobs-and-events/publicPage";
import {
  spaceIndexPage,
  spacePublicPages,
} from "./(public)/spaces/publicPages";
import { publicPage as visionPage } from "./(public)/vision/publicPage";
import { newThisWeekPage } from "./(utilities)/new-this-week/publicPage";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { mapIndexPage } from "@/composition/publicMapPages";
import { eventIndexPage, eventPublicPages } from "@/events/publicPages";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { jobIndexPage, jobPublicPages } from "@/jobs/publicPages";
import { getPublicJobs } from "@/jobs/read";
import { sitemapEntries, type PublicPageDescriptor } from "@/lib/publicPages";
import {
  organizationIndexPage,
  organizationPublicPages,
} from "@/organizations/publicPages";
import { builderPublicPages } from "@/profile/public/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listEmployerLocationPages } from "@/queries/employerCareers";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { listIndexableJobFacetPages } from "@/queries/jobFacets";
import { listJobRoles, payByRole } from "@/queries/jobRoles";
import { reportPublicPages } from "@/reports/publicPages";

export const revalidate = 3600;

function staticPublicPages(context: EventReadContext): PublicPageDescriptor[] {
  const [openCohort, weeklyNight, whyNight] = cohortIndexPages();
  const [reports, jobsReport] = reportPublicPages();
  return [
    mapIndexPage(),
    eventIndexPage(context),
    jobIndexPage(),
    newThisWeekPage(),
    organizationIndexPage(),
    spaceIndexPage,
    openCohort!,
    visionPage,
    betaPage,
    checkPage,
    weeklyNight!,
    whyNight!,
    ...guidePublicPages(context),
    ...fundingPublicPages(context.today),
    aboutPage,
    chatgptPage,
    methodologyPage,
    dataPublicPage(),
    ...citationKitPublicPages(),
    developersPage,
    reports!,
    jobsReport!,
    termsPage,
    privacyPage,
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [context, cohorts, organizations, spaces, builders] = await Promise.all(
    [
      readEventContext(),
      cohortPublicPages(),
      organizationPublicPages(),
      spacePublicPages(),
      builderPublicPages(),
    ],
  );
  const events = await eventPublicPages(context);
  const projection = getBuffaloNowProjection(
    context.today,
    undefined,
    [],
    context.events,
  );
  const roles = listJobRoles(projection);
  return sitemapEntries([
    ...staticPublicPages(context),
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

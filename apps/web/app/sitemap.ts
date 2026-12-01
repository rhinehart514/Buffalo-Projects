import type { MetadataRoute } from "next";

import { publicPage as aboutPage } from "./(public)/about/publicPage";
import { publicPage as betaPage } from "./(public)/beta/publicPage";
import {
  cohortIndexPages,
  cohortPublicPages,
} from "./(public)/cohorts/publicPages";
import { citationKitPublicPages } from "./(public)/data/jobs/cite/publicPage";
import { dataPublicPage } from "./(public)/data/jobs/publicPage";
import { publicPage as developersPage } from "./(public)/developers/publicPage";
import { guidePublicPages } from "./(public)/guides/publicPages";
import { publicPage as privacyPage } from "./(public)/legal/privacy/publicPage";
import { publicPage as termsPage } from "./(public)/legal/terms/publicPage";
import { newThisWeekPage } from "./(utilities)/new-this-week/publicPage";
import { spacePublicPages } from "./(utilities)/spaces/publicPages";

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
import { asksIndexPage } from "@/projectAsks/publicPage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listEmployerLocationPages } from "@/queries/employerCareers";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { listIndexableJobFacetPages } from "@/queries/jobFacets";
import { listJobRoles, payByRole } from "@/queries/jobRoles";
import { reportPublicPages } from "@/reports/publicPages";

export const revalidate = 3600;

function staticPublicPages(context: EventReadContext): PublicPageDescriptor[] {
  const [weeklyNight, whyNight] = cohortIndexPages();
  return [
    mapIndexPage(),
    eventIndexPage(context),
    jobIndexPage(),
    newThisWeekPage(),
    organizationIndexPage(),
    asksIndexPage(),
    betaPage,
    weeklyNight!,
    whyNight!,
    ...guidePublicPages(context),
    aboutPage,
    dataPublicPage(),
    ...citationKitPublicPages(),
    developersPage,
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
    ...reportPublicPages(),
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

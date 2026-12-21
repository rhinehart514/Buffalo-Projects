import type { MetadataRoute } from "next";

import { publicPage as aboutPage } from "./(public)/about/publicPage";
import { publicPage as chatgptPage } from "./(public)/chatgpt/publicPage";
import { citationKitPublicPages } from "./(public)/data/jobs/cite/publicPage";
import { dataPublicPage } from "./(public)/data/jobs/publicPage";
import { publicPage as developersPage } from "./(public)/developers/publicPage";
import { fundingPublicPages } from "./(public)/funding/publicPage";
import { guidePublicPages } from "./(public)/guides/publicPages";
import { publicPage as privacyPage } from "./(public)/legal/privacy/publicPage";
import { publicPage as termsPage } from "./(public)/legal/terms/publicPage";
import { publicPage as methodologyPage } from "./(public)/methodology/jobs-and-events/publicPage";
import { publicPage as releasesPage } from "./(public)/releases/publicPage";
import { publicPage as supportPage } from "./(public)/support/publicPage";
import { publicPage as tuesdaysPage } from "./(public)/tuesdays/publicPage";
import { newThisWeekPage } from "./(utilities)/new-this-week/publicPage";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { mapIndexPage, mapPage } from "@/composition/publicMapPages";
import { eventIndexPage, eventPublicPages } from "@/events/publicPages";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { jobIndexPage, jobPublicPages } from "@/jobs/publicPages";
import { getPublicJobs } from "@/jobs/read";
import { sitemapEntries, type PublicPageDescriptor } from "@/lib/publicPages";
import {
  employersPage,
  organizationIndexPage,
  organizationPublicPages,
} from "@/organizations/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listEmployerLocationPages } from "@/queries/employerCareers";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { listIndexableJobFacetPages } from "@/queries/jobFacets";
import { jobsByRolePath, listJobRoles, payByRole } from "@/queries/jobRoles";
import { liveReleases } from "@/releases/releases";
import { reportPublicPages } from "@/reports/publicPages";

export const revalidate = 3600;

function staticPublicPages(context: EventReadContext): PublicPageDescriptor[] {
  const [reports, jobsReport] = reportPublicPages();
  return [
    mapIndexPage(),
    mapPage(),
    eventIndexPage(context),
    jobIndexPage(),
    newThisWeekPage(),
    organizationIndexPage(),
    employersPage(),
    tuesdaysPage,
    // A door opens each day of the run, so the page changed on the newest one.
    {
      ...releasesPage,
      lastModified:
        liveReleases(context.today)[0]?.date ?? releasesPage.lastModified,
    },
    // The builder door, Your projects: it takes an idea or an address from
    // anyone. Nothing about a builder is public (12/9), so no /b/ pages.
    { path: "/projects", changeFrequency: "daily", priority: 0.7 },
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
    supportPage,
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [context, organizations] = await Promise.all([
    readEventContext(),
    organizationPublicPages(),
  ]);
  const events = await eventPublicPages(context);
  const projection = getBuffaloNowProjection(
    context.today,
    undefined,
    [],
    context.events,
  );
  const roles = listJobRoles(projection);
  const roleJobs = jobsByRolePath(projection.data.jobs);
  return sitemapEntries([
    ...staticPublicPages(context),
    ...reportPublicPages().slice(2),
    ...organizations,
    ...jobPublicPages({
      employerLocations: listEmployerLocationPages(projection),
      entryLevelItTotal: getEntryLevelItJobs(
        getPublicJobs(),
        FIRST_SEEN_LEDGER.jobs,
      ).total,
      roles: roles.map((role) => ({
        path: role.path,
        indexable: role.indexable,
        jobs: roleJobs.get(role.path) ?? [],
      })),
      hasPayByRole:
        payByRole(roles.filter((role) => role.indexable)).length > 0,
      facets: listIndexableJobFacetPages(projection),
    }),
    ...events,
  ]);
}

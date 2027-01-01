import { publicPage as aboutPage } from "./(public)/about/publicPage";
import { publicPage as changelogPage } from "./(public)/changelog/publicPage";
import { publicPage as addressPage } from "./(public)/data/address/publicPage";
import { filingsPublicPages } from "./(public)/data/filings/publicPage";
import { citationKitPublicPages } from "./(public)/data/jobs/cite/publicPage";
import { dataPublicPage } from "./(public)/data/jobs/publicPage";
import { publicPage as developersPage } from "./(public)/developers/publicPage";
import { publicPage as artsAwardsPage } from "./(public)/funding/arts/publicPage";
import { fundingPublicPages } from "./(public)/funding/publicPage";
import { guidePublicPages } from "./(public)/guides/publicPages";
import { publicPage as privacyPage } from "./(public)/legal/privacy/publicPage";
import { publicPage as termsPage } from "./(public)/legal/terms/publicPage";
import { publicPage as methodologyPage } from "./(public)/methodology/jobs-and-events/publicPage";
import { sellingPublicPages } from "./(public)/places-to-sell/publicPage";
import { sellPublicPages } from "./(public)/sell/publicPage";
import { publicPage as supportPage } from "./(public)/support/publicPage";
import { publicPage as tuesdaysPage } from "./(public)/tuesdays/publicPage";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { mapIndexPage, mapPage } from "@/composition/publicMapPages";
import {
  eventIndexPage,
  eventPublicPages,
  hasWeekendPicks,
  weekendPage,
} from "@/events/publicPages";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { collectionHoldsIndex } from "@/jobs/history/jobHistoryLedger";
import { hasJobDescription } from "@/jobs/jobDescriptionText";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  apprenticeshipsPage,
  jobIndexPage,
  newestFirstSeen,
} from "@/jobs/publicPages";
import {
  jobPath,
  MIN_INDEXABLE_COLLECTION_JOBS,
} from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import type { PublicPageDescriptor } from "@/lib/publicPages";
import {
  employersPage,
  organizationIndexPage,
  organizationPublicPages,
} from "@/organizations/publicPages";
import {
  buffaloNowProjection,
  type BuffaloNowProjection,
} from "@/queries/buffaloNow";
import {
  ENTRY_LEVEL_IT_PATH,
  type JobPagesState,
  listJobDetailPages,
  listJobListPages,
} from "@/queries/jobListPages";
import { liveReleases } from "@/releases/releases";
import { reportPublicPages } from "@/reports/publicPages";
import { listApprenticeships, trainingCheckedAt } from "@/training/catalog";

function staticPublicPages(
  context: EventReadContext,
  projection: BuffaloNowProjection,
): PublicPageDescriptor[] {
  return [
    ...(hasWeekendPicks(context) ? [weekendPage(context)] : []),
    mapIndexPage(),
    mapPage(),
    eventIndexPage(context),
    jobIndexPage(),
    apprenticeshipsPage(trainingCheckedAt(listApprenticeships(context.today))),
    organizationIndexPage(),
    employersPage(),
    tuesdaysPage,
    {
      ...changelogPage,
      lastModified:
        liveReleases(context.today)[0]?.date ?? changelogPage.lastModified,
    },
    // The builder door, Your projects: it takes an idea or an address from
    // anyone. Nothing about a builder is public (12/9), so no /b/ pages.
    { path: PROJECTS_PATH, changeFrequency: "daily", priority: 0.7 },
    ...guidePublicPages(context),
    ...fundingPublicPages(context.today),
    ...sellingPublicPages(context.today),
    ...sellPublicPages(),
    artsAwardsPage,
    addressPage,
    ...filingsPublicPages(),
    aboutPage,
    methodologyPage,
    dataPublicPage(),
    ...citationKitPublicPages(projection),
    developersPage,
    ...reportPublicPages(),
    termsPage,
    privacyPage,
    { path: "/legal/credits", lastModified: "2026-12-18" },
    supportPage,
  ];
}

/**
 * A list is dated by when it last gained an opening and an opening by when we
 * first saw it: a lastmod that moves with every source check teaches Google to
 * ignore it.
 */
function jobPages(state: JobPagesState): PublicPageDescriptor[] {
  const { generatedAt } = PUBLISHED_JOBS_SNAPSHOT;
  return [
    ...listJobListPages(state, (kind, slug, openings) =>
      collectionHoldsIndex(kind, slug, openings, MIN_INDEXABLE_COLLECTION_JOBS),
    ).map(({ path, priority, jobs }) => ({
      path,
      lastModified:
        path === ENTRY_LEVEL_IT_PATH ? generatedAt : newestFirstSeen(jobs),
      changeFrequency: "daily" as const,
      priority,
    })),
    ...listJobDetailPages(state, hasJobDescription).map((job) => ({
      path: jobPath(job),
      lastModified: jobFirstSeenAt(job, generatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.65,
    })),
  ];
}

/**
 * Every public page a search engine may list, with its dates. Google is
 * offered the few in lib/googlePages.ts; IndexNow announces the rest to Bing
 * and others as they change.
 */
export async function publicPageIndex(): Promise<PublicPageDescriptor[]> {
  const [jobs, context, organizations] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
    organizationPublicPages(),
  ]);
  const projection = buffaloNowProjection(jobs, context);
  return [
    ...staticPublicPages(context, projection),
    ...organizations,
    ...jobPages({ snapshot: jobs, projection, now: new Date() }),
    ...eventPublicPages(context),
  ];
}

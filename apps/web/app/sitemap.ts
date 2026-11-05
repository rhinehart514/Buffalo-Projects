import type { MetadataRoute } from "next";

import {
  AI_GUIDE_TEXT_REVIEWED_AT,
  type AiGuidePath,
  guideModifiedAt,
  upcomingTechEvents,
} from "./(public)/guides/_components/guideDates";

import { FIRST_SEEN_LEDGER, jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { collectionHoldsIndex } from "@/changes/jobHistoryLedger";
import { listPublicCohortProjections } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { eventFirstSeenAt, pastEventEntries } from "@/events/eventLedger";
import { indexableHolidayPages } from "@/events/holidayPages";
import { indexableEventHubPages } from "@/events/hubPages";
import { currentEventRecords } from "@/events/liveRecords";
import {
  eventPath,
  getPublicEvents,
  getSearchIndexedEvents,
} from "@/events/publicIndex";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { indexableEventListPages } from "@/events/topicPages";
import { hasJobDescription } from "@/jobs/jobDescriptionText";
import { INDEXABLE_CITY_COLLECTIONS, EMPLOYER_COLLECTIONS, MIN_INDEXABLE_COLLECTION_JOBS, SECTOR_COLLECTIONS, jobPath } from "@/jobs/publicIndex";
import { getPublicJobs } from "@/jobs/read";
import { isIndexableJobPage } from "@/jobs/publishedDescriptions";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import {
  isIndexableOrganization,
  organizationLastModified,
} from "@/organizations/search";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listEmployerLocationPages } from "@/queries/employerCareers";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { listIndexableJobFacetPages } from "@/queries/jobFacets";
import { listJobRoles, payByRole } from "@/queries/jobRoles";
import {
  JOBS_EDITIONS,
  LATEST_JOBS_EDITION,
  TECH_PULSE_EDITIONS,
} from "@/reports/editions";
import {
  JOBS_EDITIONS_PATH,
  jobsEditionPath,
} from "@/reports/jobsEditionPaths";
import { LATEST_REPORT } from "@/reports/published";
import { todayIso } from "@/time/buffaloDate";
import { getSiteUrl } from "@/utils/env";

// Regenerate at most hourly. Public reads come from the cached read model,
// and each listing already degrades to an empty section on a failed read.
export const revalidate = 3600;

/** The newest first-seen time among a hub's openings: when it last gained one. */
function newestFirstSeen(
  jobs: readonly {
    id: string | null;
    sourceId: string;
    title: string | null;
  }[],
): string {
  return (
    jobs.reduce((newest, job) => {
      const seen = jobFirstSeenAt(job, PUBLISHED_JOBS_SNAPSHOT.generatedAt);
      return seen > newest ? seen : newest;
    }, "") || PUBLISHED_JOBS_SNAPSHOT.generatedAt
  );
}

const STATIC_ROUTES = [
  "/",
  "/events",
  "/jobs",
  "/new-this-week",
  "/organizations",
  "/spaces",
  "/open-cohort",
  "/shipped",
  "/vision",
  "/cohorts/october-13",
  "/cohorts/october-13/why",
  "/guides/learn-ai-buffalo",
  "/guides/ai-events-buffalo",
  "/guides/buffalo-jobs",
  "/guides/wny-ai-resources",
  "/about",
  "/chatgpt",
  "/methodology/jobs-and-events",
  "/data/jobs",
  "/developers",
  "/reports",
  "/reports/buffalo-jobs",
  "/legal/terms",
  "/legal/privacy",
] as const;

type StaticRoute = (typeof STATIC_ROUTES)[number];

const STATIC_LAST_MODIFIED = new Map<StaticRoute, string>([
  // The map and events change with every refresh; their dates follow the data.
  ["/", PUBLISHED_JOBS_SNAPSHOT.generatedAt],
  ["/events", currentEventRecords().generatedAt],
  ["/jobs", ["2026-09-26", PUBLISHED_JOBS_SNAPSHOT.generatedAt].sort().at(-1)!],
  ["/new-this-week", FIRST_SEEN_LEDGER.updatedAt],
  ["/organizations", "2026-10-19"],
  ["/spaces", "2026-10-23"],
  ["/open-cohort", "2026-10-14"],
  ["/shipped", "2026-10-23"],
  ["/vision", "2026-10-27"],
  ["/cohorts/october-13", "2026-09-26"],
  ["/guides/buffalo-jobs", PUBLISHED_JOBS_SNAPSHOT.generatedAt],
  ["/about", "2026-10-29"],
  ["/chatgpt", "2026-10-06"],
  ["/methodology/jobs-and-events", "2026-10-26"],
  ["/data/jobs", PUBLISHED_JOBS_SNAPSHOT.generatedAt],
  ["/developers", "2026-10-26"],
  ["/reports", LATEST_REPORT.publishedOn],
  [JOBS_EDITIONS_PATH, LATEST_JOBS_EDITION.rebuiltOn],
  ["/legal/terms", "2026-04-01"],
  ["/legal/privacy", "2026-11-01"],
]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await syncLiveEvents();
  const baseUrl = getSiteUrl();
  const [publicSpaces, publicOrganizations, publicCohorts, publicBuilders] =
    await Promise.all([
      listPublicSpaceProjections(),
      // A failed canonical read cannot restore a withdrawn derived listing.
      // Other public domains can remain discoverable while this store recovers.
      listPublicOrganizationProjections().catch(() => []),
      listPublicCohortProjections(createFirestoreCohortRepository()).catch(
        () => [],
      ),
      // Only Builders who chose public privacy, stay listed, and have a
      // visible project or public work entry. Private and link-only
      // records are never indexed.
      listPublicBuilderDirectory().catch(() => []),
    ]);

  // The AI guides list live tech events, so each one changes when those
  // listings do, or when its text was last reviewed, whichever is later.
  const techEventsCheckedAt = upcomingTechEvents().checkedAt;
  const staticRoutes: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified:
      path in AI_GUIDE_TEXT_REVIEWED_AT
        ? guideModifiedAt(
            AI_GUIDE_TEXT_REVIEWED_AT[path as AiGuidePath],
            techEventsCheckedAt,
          )
        : STATIC_LAST_MODIFIED.get(path),
    changeFrequency:
      path === "/" ||
      path === "/events" ||
      path === "/jobs" ||
      path === "/new-this-week"
        ? "daily"
        : path === "/shipped"
          ? "weekly"
          : "monthly",
    priority:
      path === "/"
        ? 1
        : path === "/events" || path === "/jobs"
          ? 0.8
          : path === "/organizations" || path === "/spaces"
            ? 0.7
            : path.startsWith("/guides/")
              ? 0.7
              : 0.5,
  }));

  const jobs: MetadataRoute.Sitemap = getPublicJobs()
    .filter(isIndexableJobPage)
    // A job page without the posting's text is noindex; see [jobId]/page.tsx.
    .filter(hasJobDescription)
    .map((job) => ({
      url: `${baseUrl}${jobPath(job)}`,
      // The listing itself, not the daily source check: a lastmod that moves
      // every refresh teaches Google to ignore it.
      lastModified: jobFirstSeenAt(job, PUBLISHED_JOBS_SNAPSHOT.generatedAt),
      changeFrequency: "weekly",
      priority: 0.65,
    }));
  const employerPages: MetadataRoute.Sitemap = EMPLOYER_COLLECTIONS.filter(
    (collection) =>
      collectionHoldsIndex(
        "employer",
        collection.slug,
        collection.jobs.length,
        MIN_INDEXABLE_COLLECTION_JOBS,
      ),
  ).map((collection) => ({
    url: `${baseUrl}/jobs/employer/${collection.slug}`,
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 0.65,
  }));
  const employerLocationPages: MetadataRoute.Sitemap =
    listEmployerLocationPages(getBuffaloNowProjection())
      .filter((page) => page.indexable)
      .map((page) => ({
        url: `${baseUrl}/jobs/employer/${page.employer}/${page.location}`,
        lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
        changeFrequency: "daily",
        priority: 0.6,
      }));
  const locationPages: MetadataRoute.Sitemap = INDEXABLE_CITY_COLLECTIONS.map(
    (collection) => ({
      url: `${baseUrl}/jobs/location/${collection.slug}`,
      // When the town last gained an opening, not the daily source check.
      lastModified: newestFirstSeen(collection.jobs),
      changeFrequency: "daily",
      priority: 0.6,
    }),
  );
  const sectorPages: MetadataRoute.Sitemap = SECTOR_COLLECTIONS.filter(
    (collection) =>
      collectionHoldsIndex(
        "sector",
        collection.slug,
        collection.jobs.length,
        MIN_INDEXABLE_COLLECTION_JOBS,
      ),
  ).map((collection) => ({
    url: `${baseUrl}/jobs/sector/${collection.slug}`,
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 0.65,
  }));
  // Listed only while enough openings qualify, like the collection pages.
  const entryLevelIt: MetadataRoute.Sitemap =
    getEntryLevelItJobs(getPublicJobs(), FIRST_SEEN_LEDGER.jobs).total >=
    MIN_INDEXABLE_COLLECTION_JOBS
      ? [
          {
            url: `${baseUrl}/jobs/entry-level-it`,
            lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
            changeFrequency: "daily",
            priority: 0.65,
          },
        ]
      : [];
  // Role pages, their index, and the pay table, each only while indexable.
  const roles = listJobRoles(getBuffaloNowProjection()).filter(
    (role) => role.indexable,
  );
  const rolePages: MetadataRoute.Sitemap = [
    ...(roles.length ? ["/jobs/role"] : []),
    ...(payByRole(roles).length ? ["/jobs/pay"] : []),
    ...roles.map((role) => role.path),
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 0.6,
  }));
  // Part-time, remote, no-degree and internship pages, each only while it
  // has enough openings; lastmod is when the page last gained one.
  const jobFacetPages: MetadataRoute.Sitemap = listIndexableJobFacetPages(
    getBuffaloNowProjection(),
  ).map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified: newestFirstSeen(page.projection.data.jobs),
    changeFrequency: "daily",
    priority: 0.6,
  }));
  const events: MetadataRoute.Sitemap = getSearchIndexedEvents().map(
    (event) => ({
      url: `${baseUrl}${eventPath(event)}`,
      // When the page first appeared, not the daily source read: a lastmod
      // that moves every refresh teaches Google to ignore it.
      lastModified: eventFirstSeenAt(event) ?? event.checkedAt,
      changeFrequency: event.isRecurring ? "weekly" : "monthly",
      priority: event.startDate ? 0.65 : 0.55,
    }),
  );
  // Topic and this-week pages, listed only while they have enough events.
  const eventListPages: MetadataRoute.Sitemap = indexableEventListPages().map(
    (page) => ({
      url: `${baseUrl}${page.path}`,
      lastModified: page.lastModified,
      changeFrequency: "daily",
      priority: 0.7,
    }),
  );
  // Series, venue, and weekend pages, each only while indexable.
  const eventHubPages: MetadataRoute.Sitemap = indexableEventHubPages(
    getPublicEvents(),
    todayIso(),
    pastEventEntries(todayIso()),
    (event) => eventFirstSeenAt(event),
  ).map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified: page.lastModified,
    changeFrequency: "daily",
    priority: 0.7,
  }));
  // Holiday hub and theme pages, each only while it lists three or more
  // events, dated by the newest listing's first appearance.
  const holidayPages: MetadataRoute.Sitemap = indexableHolidayPages(
    getPublicEvents(),
    todayIso(),
    (event) => eventFirstSeenAt(event),
  ).map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified: page.lastModified,
    changeFrequency: "daily",
    priority: 0.7,
  }));
  const organizations: MetadataRoute.Sitemap = publicOrganizations
    .filter(isIndexableOrganization)
    .map((projection) => ({
      url: `${baseUrl}/organizations/${projection.organization.slug}`,
      lastModified: organizationLastModified(projection, FIRST_SEEN_LEDGER),
      changeFrequency: "weekly",
      priority: 0.6,
    }));
  const spaces: MetadataRoute.Sitemap = publicSpaces.map((space) => ({
    url: `${baseUrl}/spaces/${space.slug}`,
    lastModified: space.updatedAt,
    changeFrequency: "weekly",
    priority: 0.65,
  }));

  // Each month's fixed page; /reports/buffalo-jobs, the newest, is static.
  const jobsEditions: MetadataRoute.Sitemap = JOBS_EDITIONS.map((edition) => ({
    url: `${baseUrl}${jobsEditionPath(edition.edition)}`,
    lastModified: edition.rebuiltOn,
    changeFrequency: "yearly",
    priority: 0.6,
  }));

  const techPulseEditions: MetadataRoute.Sitemap = TECH_PULSE_EDITIONS.map(
    (edition) => ({
      url: `${baseUrl}/reports/tech-hiring-pulse/${edition.edition}`,
      lastModified: edition.rebuiltOn,
      changeFrequency: "yearly",
      priority: 0.6,
    }),
  );

  const cohorts: MetadataRoute.Sitemap = publicCohorts
    .filter(
      (cohort) =>
        cohort.slug &&
        !STATIC_ROUTES.some((path) => path === `/cohorts/${cohort.slug}`),
    )
    .map((cohort) => ({
      url: `${baseUrl}/cohorts/${cohort.slug}`,
    }));

  // The directory is listed only once it has someone in it; an empty
  // directory page is noindex.
  const builderDirectory: MetadataRoute.Sitemap =
    publicBuilders.length > 0
      ? [
          {
            url: `${baseUrl}/builders`,
            changeFrequency: "weekly",
            priority: 0.6,
          },
        ]
      : [];
  const builders: MetadataRoute.Sitemap = publicBuilders.map((builder) => ({
    url: `${baseUrl}/b/${encodeURIComponent(builder.handle)}`,
    lastModified: builder.lastActiveAt?.toISOString(),
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  return [
    ...staticRoutes,
    ...jobsEditions,
    ...techPulseEditions,
    ...cohorts,
    ...organizations,
    ...spaces,
    ...builderDirectory,
    ...builders,
    ...employerPages,
    ...employerLocationPages,
    ...locationPages,
    ...sectorPages,
    ...entryLevelIt,
    ...rolePages,
    ...jobFacetPages,
    ...jobs,
    ...eventListPages,
    ...eventHubPages,
    ...holidayPages,
    ...events,
  ];
}

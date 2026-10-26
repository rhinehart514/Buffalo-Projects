import type { MetadataRoute } from "next";

import { FIRST_SEEN_LEDGER, jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { collectionHoldsIndex } from "@/changes/jobHistoryLedger";
import { listPublicCohortProjections } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import { eventPath, getSearchIndexedEvents } from "@/events/publicIndex";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { indexableEventListPages } from "@/events/topicPages";
import {
  INDEXABLE_CITY_COLLECTIONS,
  EMPLOYER_COLLECTIONS,
  MIN_INDEXABLE_COLLECTION_JOBS,
  SECTOR_COLLECTIONS,
  getPublicJobs,
  jobPath,
} from "@/jobs/publicIndex";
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
import { listJobRoles, payByRole } from "@/queries/jobRoles";
import {
  AUGUST_2026_JOBS_EDITION,
  SEPTEMBER_2026_JOBS_EDITION,
  TECH_PULSE_EDITIONS,
} from "@/reports/editions";
import { LATEST_REPORT } from "@/reports/published";
import { getSiteUrl } from "@/utils/env";

// Regenerate at most hourly. Public reads come from the cached read model,
// and each listing already degrades to an empty section on a failed read.
export const revalidate = 3600;

const STATIC_ROUTES = [
  "/",
  "/events",
  "/jobs",
  "/new-this-week",
  "/organizations",
  "/spaces",
  "/open-cohort",
  "/shipped",
  "/build-season",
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
  "/reports/buffalo-jobs-august-2026",
  "/reports/buffalo-jobs-september-2026",
  "/legal/terms",
  "/legal/privacy",
] as const;

type StaticRoute = (typeof STATIC_ROUTES)[number];

const STATIC_LAST_MODIFIED = new Map<StaticRoute, string>([
  ["/", "2026-09-26"],
  ["/events", "2026-09-26"],
  ["/jobs", ["2026-09-26", PUBLISHED_JOBS_SNAPSHOT.generatedAt].sort().at(-1)!],
  ["/new-this-week", FIRST_SEEN_LEDGER.updatedAt],
  ["/organizations", "2026-09-03"],
  ["/spaces", "2026-09-02"],
  ["/open-cohort", "2026-09-26"],
  ["/shipped", "2026-10-23"],
  ["/build-season", "2026-10-23"],
  ["/cohorts/october-13", "2026-09-26"],
  ["/guides/learn-ai-buffalo", "2026-08-24"],
  ["/guides/ai-events-buffalo", "2026-08-24"],
  ["/guides/buffalo-jobs", PUBLISHED_JOBS_SNAPSHOT.generatedAt],
  ["/guides/wny-ai-resources", "2026-08-24"],
  ["/about", "2026-08-24"],
  ["/chatgpt", "2026-10-06"],
  ["/methodology/jobs-and-events", "2026-08-14"],
  ["/data/jobs", PUBLISHED_JOBS_SNAPSHOT.generatedAt],
  ["/developers", "2026-10-26"],
  ["/reports", LATEST_REPORT.publishedOn],
  ["/reports/buffalo-jobs-august-2026", AUGUST_2026_JOBS_EDITION.rebuiltOn],
  [
    "/reports/buffalo-jobs-september-2026",
    SEPTEMBER_2026_JOBS_EDITION.rebuiltOn,
  ],
  ["/legal/terms", "2026-04-01"],
  ["/legal/privacy", "2026-10-24"],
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

  const staticRoutes: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: STATIC_LAST_MODIFIED.get(path),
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
      lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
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
  const events: MetadataRoute.Sitemap = getSearchIndexedEvents().map(
    (event) => ({
      url: `${baseUrl}${eventPath(event)}`,
      // When Buffalo Projects last read the source; every record carries it.
      lastModified: event.checkedAt,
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
  const organizations: MetadataRoute.Sitemap = publicOrganizations
    .filter(isIndexableOrganization)
    .map((projection) => ({
      url: `${baseUrl}/organizations/${projection.organization.slug}`,
      lastModified: organizationLastModified(projection),
      changeFrequency: "weekly",
      priority: 0.6,
    }));
  const spaces: MetadataRoute.Sitemap = publicSpaces.map((space) => ({
    url: `${baseUrl}/spaces/${space.slug}`,
    lastModified: space.updatedAt,
    changeFrequency: "weekly",
    priority: 0.65,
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
    ...jobs,
    ...eventListPages,
    ...events,
  ];
}

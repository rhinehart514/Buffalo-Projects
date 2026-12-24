import { hasJobDescription } from "./jobDescriptionText";
import { readJobCollections } from "./publicIndex";
import { MIN_INDEXABLE_COLLECTION_JOBS, jobPath } from "./publicPresentation";
import { isIndexableJobPage } from "./publishedDescriptions";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "./publishedSnapshot";
import { getPublicJobs } from "./read";

import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { collectionHoldsIndex } from "@/jobs/history/jobHistoryLedger";
import { locationJobsPath, employerJobsPath } from "@/lib/pagePaths";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function jobIndexPage(): PublicPageDescriptor {
  return {
    path: "/jobs",
    discovery: {
      llms: {
        label: "Buffalo and Western New York jobs",
        description:
          "Published job openings from credited employer sources, each with a detail page.",
      },
      agents: { label: "Buffalo and Western New York jobs" },
    },
    lastModified: ["2026-09-26", PUBLISHED_JOBS_SNAPSHOT.generatedAt]
      .sort()
      .at(-1)!,
    changeFrequency: "daily",
    priority: 0.8,
  };
}

type JobIdentityRow = {
  id: string | null;
  sourceId: string;
  title: string | null;
};

/**
 * The newest first-seen time among a hub's openings: when it last gained one.
 * A lastmod that moves on every refresh teaches Google to ignore it.
 */
export function newestFirstSeen(jobs: readonly JobIdentityRow[]): string {
  return (
    jobs.reduce((newest, job) => {
      const seen = jobFirstSeenAt(job, PUBLISHED_JOBS_SNAPSHOT.generatedAt);
      return seen > newest ? seen : newest;
    }, "") || PUBLISHED_JOBS_SNAPSHOT.generatedAt
  );
}

export interface JobPublicPageInputs {
  employerLocations: readonly {
    employer: string;
    location: string;
    indexable: boolean;
    jobs: readonly JobIdentityRow[];
  }[];
  entryLevelItTotal: number;
  roles: readonly {
    path: string;
    indexable: boolean;
    jobs: readonly JobIdentityRow[];
  }[];
  hasPayByRole: boolean;
  facets: readonly {
    path: string;
    projection: { data: { jobs: readonly JobIdentityRow[] } };
  }[];
}

export function jobPublicPages(
  inputs: JobPublicPageInputs,
  snapshot: PublishedJobsSnapshot,
): PublicPageDescriptor[] {
  const now = new Date();
  const { employers, indexableCities, sectors } = readJobCollections(
    now,
    snapshot,
  );
  const jobs: PublicPageDescriptor[] = getPublicJobs(now, snapshot)
    .filter(isIndexableJobPage)
    // A job page without the posting's text is noindex; see [jobId]/page.tsx.
    .filter(hasJobDescription)
    .map((job) => ({
      path: `${jobPath(job)}`,
      // The listing itself, not the daily source check: a lastmod that moves
      // every refresh teaches Google to ignore it.
      lastModified: jobFirstSeenAt(job, PUBLISHED_JOBS_SNAPSHOT.generatedAt),
      changeFrequency: "weekly",
      priority: 0.65,
    }));
  const employerPages: PublicPageDescriptor[] = employers
    .filter((collection) =>
      collectionHoldsIndex(
        "employer",
        collection.slug,
        collection.jobs.length,
        MIN_INDEXABLE_COLLECTION_JOBS,
      ),
    )
    .map((collection) => ({
      path: employerJobsPath(collection.slug),
      lastModified: newestFirstSeen(collection.jobs),
      changeFrequency: "daily",
      priority: 0.65,
    }));
  const employerLocationPages: PublicPageDescriptor[] = inputs.employerLocations
    .filter((page) => page.indexable)
    .map((page) => ({
      path: `${employerJobsPath(page.employer)}/${page.location}`,
      lastModified: newestFirstSeen(page.jobs),
      changeFrequency: "daily",
      priority: 0.6,
    }));
  const locationPages: PublicPageDescriptor[] = indexableCities.map(
    (collection) => ({
      path: locationJobsPath(collection.slug),
      // When the town last gained an opening, not the daily source check.
      lastModified: newestFirstSeen(collection.jobs),
      changeFrequency: "daily",
      priority: 0.6,
    }),
  );
  const sectorPages: PublicPageDescriptor[] = sectors
    .filter((collection) =>
      collectionHoldsIndex(
        "sector",
        collection.slug,
        collection.jobs.length,
        MIN_INDEXABLE_COLLECTION_JOBS,
      ),
    )
    .map((collection) => ({
      path: `/jobs/sector/${collection.slug}`,
      lastModified: newestFirstSeen(collection.jobs),
      changeFrequency: "daily",
      priority: 0.65,
    }));
  // Listed only while enough openings qualify, like the collection pages.
  const entryLevelIt: PublicPageDescriptor[] =
    inputs.entryLevelItTotal >= MIN_INDEXABLE_COLLECTION_JOBS
      ? [
          {
            path: `/jobs/entry-level-it`,
            lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
            changeFrequency: "daily",
            priority: 0.65,
          },
        ]
      : [];
  // Role pages, their index, and the pay table, each only while indexable.
  const roles = inputs.roles.filter((role) => role.indexable);
  const allRoleJobs = roles.flatMap((role) => role.jobs);
  const rolePages: PublicPageDescriptor[] = [
    ...(roles.length ? [{ path: "/jobs/role", jobs: allRoleJobs }] : []),
    ...(inputs.hasPayByRole ? [{ path: "/jobs/pay", jobs: allRoleJobs }] : []),
    ...roles,
  ].map(({ path, jobs }) => ({
    path,
    lastModified: newestFirstSeen(jobs),
    changeFrequency: "daily",
    priority: 0.6,
  }));
  // Part-time, remote, no-degree and internship pages, each only while it
  // has enough openings; lastmod is when the page last gained one.
  const jobFacetPages: PublicPageDescriptor[] = inputs.facets.map((page) => ({
    path: `${page.path}`,
    lastModified: newestFirstSeen(page.projection.data.jobs),
    changeFrequency: "daily",
    priority: 0.6,
  }));
  return [
    ...employerPages,
    ...employerLocationPages,
    ...locationPages,
    ...sectorPages,
    ...entryLevelIt,
    ...rolePages,
    ...jobFacetPages,
    ...jobs,
  ];
}

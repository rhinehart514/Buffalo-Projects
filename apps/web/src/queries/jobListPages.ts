import type { BuffaloNowProjection } from "./buffaloNow";
import { listEmployerLocationPages } from "./employerCareers";
import { getEntryLevelItJobs } from "./entryLevelItJobs";
import { listIndexableJobFacetPages } from "./jobFacets";
import { jobsByRolePath, listJobRoles, payByRole } from "./jobRoles";

import type { JobIdentity } from "@/jobs/history/jobChanges";
import { readJobCollections } from "@/jobs/publicIndex";
import {
  jobPath,
  MIN_INDEXABLE_COLLECTION_JOBS,
} from "@/jobs/publicPresentation";
import type {
  PublishedJob,
  PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";
import { employerJobsPath, locationJobsPath } from "@/lib/pagePaths";

/** A page that lists openings and that search engines may list. */
export interface JobListPage {
  readonly path: string;
  readonly priority: number;
  readonly jobs: readonly JobIdentity[];
}

/** One published state of the jobs, and the projection compiled from it. */
export interface JobPagesState {
  readonly snapshot: PublishedJobsSnapshot;
  readonly projection: BuffaloNowProjection;
  readonly now: Date;
}

export const ENTRY_LEVEL_IT_PATH = "/jobs/entry-level-it";

/**
 * Every job list page search engines may list: what the sitemap publishes and
 * what IndexNow hears about when it changes. `holdsIndex` decides an employer
 * or field page, because the live site also reads how many openings it had in
 * the last two weeks.
 */
export function listJobListPages(
  { snapshot, projection, now }: JobPagesState,
  holdsIndex: (
    kind: "employer" | "sector",
    slug: string,
    openings: number,
  ) => boolean,
): readonly JobListPage[] {
  const { employers, indexableCities, sectors } = readJobCollections(
    now,
    snapshot,
  );
  const publicJobs = getPublicJobs(now, snapshot);
  const entryLevel = new Set(
    getEntryLevelItJobs(publicJobs, {}).openings.map(({ id }) => id),
  );
  const roles = listJobRoles(projection).filter((role) => role.indexable);
  const roleJobs = jobsByRolePath(projection.data.jobs);
  const rolePages = roles.map((role) => ({
    path: role.path,
    jobs: roleJobs.get(role.path) ?? [],
  }));
  const allRoleJobs = rolePages.flatMap((role) => role.jobs);
  return [
    ...employers
      .filter(({ slug, jobs }) => holdsIndex("employer", slug, jobs.length))
      .map(({ slug, jobs }) => ({
        path: employerJobsPath(slug),
        priority: 0.65,
        jobs,
      })),
    ...listEmployerLocationPages(projection)
      .filter((page) => page.indexable)
      .map((page) => ({
        path: `${employerJobsPath(page.employer)}/${page.location}`,
        priority: 0.6,
        jobs: page.jobs,
      })),
    ...indexableCities.map(({ slug, jobs }) => ({
      path: locationJobsPath(slug),
      priority: 0.6,
      jobs,
    })),
    ...sectors
      .filter(({ slug, jobs }) => holdsIndex("sector", slug, jobs.length))
      .map(({ slug, jobs }) => ({
        path: `/jobs/sector/${slug}`,
        priority: 0.65,
        jobs,
      })),
    ...(entryLevel.size >= MIN_INDEXABLE_COLLECTION_JOBS
      ? [
          {
            path: ENTRY_LEVEL_IT_PATH,
            priority: 0.65,
            jobs: publicJobs.filter((job) =>
              entryLevel.has(job.id ?? jobPath(job)),
            ),
          },
        ]
      : []),
    ...[
      ...(roles.length ? [{ path: "/jobs/role", jobs: allRoleJobs }] : []),
      ...(payByRole(roles).length
        ? [{ path: "/jobs/pay", jobs: allRoleJobs }]
        : []),
      ...rolePages,
      ...listIndexableJobFacetPages(projection).map((page) => ({
        path: page.path,
        jobs: page.projection.data.jobs,
      })),
    ].map((page) => ({ ...page, priority: 0.6 })),
  ];
}

/**
 * Every opening whose own page search engines may list. Without the posting's
 * text the page is a list of facts and stays out; see hasJobDescription.
 */
export function listJobDetailPages(
  { snapshot, now }: Pick<JobPagesState, "snapshot" | "now">,
  hasText: (job: PublishedJob) => boolean,
): readonly PublishedJob[] {
  return getPublicJobs(now, snapshot).filter(hasText);
}

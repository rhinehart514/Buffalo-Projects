import { listJobCollectionSlugs } from "./jobCollections";
import { listJobRoles } from "./jobRoles";

import type { JobHistory } from "@/changes/jobHistory";
import type { PublishedOpeningRead } from "@/jobs/publicRead";
import type {
  RetiredJobRedirectInputs,
  RetiredPosting,
} from "@/jobs/retiredJobRedirects";

/** Every posting the history remembers, as the redirect table reads it. */
export function retiredPostings(
  history: JobHistory,
): readonly RetiredPosting[] {
  return Object.values(history.jobs).map((record) => ({
    employer: record.employer,
    title: record.title,
    sector: record.sector,
    occupation: record.occupation,
    lastListedAt: record.intervals.at(-1)!.listedAt,
  }));
}

/** The redirect table's inputs from the current snapshot and history. */
export function retiredJobRedirectInputs({
  history,
  jobs,
  liveSlugs,
  snapshotGeneratedAt,
}: {
  history: JobHistory;
  jobs: readonly PublishedOpeningRead[];
  liveSlugs: readonly string[];
  snapshotGeneratedAt: string;
}): RetiredJobRedirectInputs {
  const projection = {
    data: { jobs: jobs.map((job) => ({ ...job, image: null })) },
  };
  return {
    snapshotGeneratedAt,
    liveSlugs,
    postings: retiredPostings(history),
    rolePaths: new Map(
      listJobRoles(projection)
        .filter((role) => role.indexable)
        .map((role) => [role.code, role.path]),
    ),
    employerSlugs: listJobCollectionSlugs("employer", projection),
    sectorSlugs: listJobCollectionSlugs("sector", projection),
  };
}

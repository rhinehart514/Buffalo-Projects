import type { BuffaloNowProjection } from "./buffaloNow";
import { listJobCollectionSlugs } from "./jobCollections";

import type { JobHistory } from "@/changes/jobHistory";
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
  projection,
  liveSlugs,
  snapshotGeneratedAt,
}: {
  history: JobHistory;
  projection: BuffaloNowProjection;
  liveSlugs: readonly string[];
  snapshotGeneratedAt: string;
}): RetiredJobRedirectInputs {
  return {
    snapshotGeneratedAt,
    liveSlugs,
    postings: retiredPostings(history),
    // Role pages are not live yet; retired postings fall through to their
    // employer or field page until they are.
    rolePaths: new Map(),
    employerSlugs: listJobCollectionSlugs("employer", projection),
    sectorSlugs: listJobCollectionSlugs("sector", projection),
  };
}

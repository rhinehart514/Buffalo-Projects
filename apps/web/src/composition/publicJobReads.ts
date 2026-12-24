import { readJobCollections } from "@/jobs/publicIndex";
import { formatJobValue } from "@/jobs/publicPresentation";
import { readPublishedJobs } from "@/jobs/publicRead";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";

export interface PublicJobCollectionSummary {
  readonly slug: string;
  readonly label: string;
  readonly count: number;
}

export const formatPublicJobValue = formatJobValue;

function summarize(
  collections: readonly {
    readonly slug: string;
    readonly label: string;
    readonly jobs: readonly unknown[];
  }[],
): readonly PublicJobCollectionSummary[] {
  return collections.map((collection) => ({
    slug: collection.slug,
    label: collection.label,
    count: collection.jobs.length,
  }));
}

/** Public distribution read for authored Job guides and dated reports. */
export function readPublicJobPublication(snapshot: PublishedJobsSnapshot) {
  const { generatedAt } = snapshot;
  const { jobs } = readPublishedJobs(new Date(generatedAt), snapshot);
  const collections = readJobCollections(new Date(), snapshot);
  return Object.freeze({
    generatedAt,
    openingCount: jobs.length,
    employerCount: collections.employers.length,
    sourceCount: new Set(jobs.map((job) => job.sourceId)).size,
    payCount: jobs.filter((job) => job.pay).length,
    knownWorkMode: jobs.filter(
      (job) => job.workMode && job.workMode !== "unknown",
    ).length,
    knownEmploymentType: jobs.filter(
      (job) => job.employmentType && job.employmentType !== "unknown",
    ).length,
    employerCollections: summarize(collections.employers),
    sectorCollections: summarize(collections.sectors),
    indexableEmployerCollections: summarize(collections.indexableEmployers),
    indexableCityCollections: summarize(collections.indexableCities),
    indexableSectorCollections: summarize(collections.indexableSectors),
  });
}

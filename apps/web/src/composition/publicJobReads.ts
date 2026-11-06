import { EMPLOYER_COLLECTIONS, INDEXABLE_CITY_COLLECTIONS, INDEXABLE_EMPLOYER_COLLECTIONS, INDEXABLE_SECTOR_COLLECTIONS, SECTOR_COLLECTIONS } from "@/jobs/publicIndex";
import { formatJobValue } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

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
export function readPublicJobPublication() {
  const generatedAt = PUBLISHED_JOBS_SNAPSHOT.generatedAt;
  const asOf = generatedAt.slice(0, 10);
  const projection = getBuffaloNowProjection(asOf, generatedAt);
  const jobs = projection.data.jobs;
  return Object.freeze({
    generatedAt,
    openingCount: jobs.length,
    employerCount: EMPLOYER_COLLECTIONS.length,
    sourceCount: new Set(jobs.map((job) => job.sourceId)).size,
    payCount: jobs.filter((job) => job.pay).length,
    knownWorkMode: jobs.filter(
      (job) => job.workMode && job.workMode !== "unknown",
    ).length,
    knownEmploymentType: jobs.filter(
      (job) => job.employmentType && job.employmentType !== "unknown",
    ).length,
    employerCollections: summarize(EMPLOYER_COLLECTIONS),
    sectorCollections: summarize(SECTOR_COLLECTIONS),
    indexableEmployerCollections: summarize(INDEXABLE_EMPLOYER_COLLECTIONS),
    indexableCityCollections: summarize(INDEXABLE_CITY_COLLECTIONS),
    indexableSectorCollections: summarize(INDEXABLE_SECTOR_COLLECTIONS),
  });
}

import { citationKitPath, CITATION_KIT_PATH } from "@/citations/kit";
import { citationOccupationJobs, citationOccupations } from "@/citations/live";
import { newestFirstSeen } from "@/jobs/publicPages";
import { MIN_INDEXABLE_COLLECTION_JOBS } from "@/jobs/publicPresentation";
import type { PublicPageDescriptor } from "@/lib/publicPages";
import type { BuffaloNowProjection } from "@/queries/buffaloNow";

export function citationKitPublicPage(
  lastModified?: string,
): PublicPageDescriptor {
  return {
    discovery: {
      llms: {
        label: "Cite Buffalo jobs",
        description:
          "For any occupation: a current paragraph, the figures behind it and a citation for each source. State employment, wages and outlook beside the postings Buffalo Projects read today.",
      },
    },
    path: CITATION_KIT_PATH,
    lastModified,
    changeFrequency: "daily",
    priority: 0.5,
  };
}

/**
 * The index and each occupation with enough postings today to say more than the
 * state's figures, the same three a job list needs. Any other renders noindex, so it stays out of the sitemap.
 */
export function citationKitPublicPages(
  projection: BuffaloNowProjection,
): PublicPageDescriptor[] {
  // Each kit is dated by its newest posting, the index by the newest of all.
  const jobs = citationOccupationJobs(projection);
  return [
    citationKitPublicPage(newestFirstSeen([...jobs.values()].flat())),
    ...citationOccupations(projection)
      .filter(
        (occupation) => occupation.openings >= MIN_INDEXABLE_COLLECTION_JOBS,
      )
      .map(
        (occupation): PublicPageDescriptor => ({
          path: citationKitPath(occupation.socCode),
          lastModified: newestFirstSeen(jobs.get(occupation.socCode) ?? []),
          changeFrequency: "daily",
          priority: 0.4,
        }),
      ),
  ];
}

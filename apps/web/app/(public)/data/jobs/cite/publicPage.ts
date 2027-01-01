import { CITATION_KIT_PATH } from "@/citations/kit";
import { citationOccupationJobs } from "@/citations/live";
import { newestFirstSeen } from "@/jobs/publicPages";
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

/** Every occupation is a choice on one page, dated by the newest posting of all. */
export function citationKitPublicPages(
  projection: BuffaloNowProjection,
): PublicPageDescriptor[] {
  return [
    citationKitPublicPage(
      newestFirstSeen([...citationOccupationJobs(projection).values()].flat()),
    ),
  ];
}

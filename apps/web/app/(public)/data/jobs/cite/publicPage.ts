import { citationKitPath, CITATION_KIT_PATH } from "@/citations/kit";
import { citationOccupations } from "@/citations/live";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function citationKitPublicPage(): PublicPageDescriptor {
  return {
    discovery: {
      llms: {
        label: "Cite Buffalo jobs",
        description:
          "For any occupation: a current paragraph, the figures behind it and a citation for each source. State employment, wages and outlook beside the postings Buffalo Projects read today.",
      },
    },
    path: CITATION_KIT_PATH,
    lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    changeFrequency: "daily",
    priority: 0.5,
  };
}

/**
 * The index and each occupation with postings today. An occupation with only
 * state figures renders noindex, so it stays out of the sitemap.
 */
export function citationKitPublicPages(): PublicPageDescriptor[] {
  return [
    citationKitPublicPage(),
    ...citationOccupations()
      .filter((occupation) => occupation.openings > 0)
      .map(
        (occupation): PublicPageDescriptor => ({
          path: citationKitPath(occupation.socCode),
          lastModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
          changeFrequency: "daily",
          priority: 0.4,
        }),
      ),
  ];
}

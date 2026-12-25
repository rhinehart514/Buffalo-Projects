import "server-only";

import type { Metadata } from "next";
import { cache } from "react";

import { JobCollectionPage } from "../_components/JobCollectionPage";
import { jobCollectionMetadata } from "../_lib/collections";

import {
  IndexAnswers,
  type IndexLink,
  IndexLinks,
  IndexNote,
} from "@/components/patterns/IndexPage";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import type { BreadcrumbStep } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { PlacePhoto } from "@/places/PlacePhoto";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { hiringFaqPage } from "@/queries/employerCareers";
import {
  getJobFacetPage,
  getTownFacetPage,
  JOB_FACETS,
  type JobFacet,
  type JobFacetPage,
  type TownFacet,
  jobFacetAnswers,
  jobFacetBasis,
  jobFacetHeading,
  jobFacetDescription,
  jobFacetSummary,
  jobFacetTitle,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";

// Share computation between metadata and rendering, without caching across requests.
export const getFacetPage = cache(async (facet: JobFacet) =>
  getJobFacetPage(facet, await readBuffaloNowProjection()),
);
export const getTownPage = cache(async (facet: TownFacet, town: string) =>
  getTownFacetPage(facet, town, await readBuffaloNowProjection()),
);

/** Required wherever O*NET occupation titles are shown. */
export function OnetAttribution() {
  return <IndexNote>{ONET_ATTRIBUTION}</IndexNote>;
}

export async function indexableFacetLinks(
  except: JobFacet | null = null,
): Promise<readonly IndexLink[]> {
  return listIndexableJobFacetPages(await readBuffaloNowProjection())
    .filter((page) => page.town === null && page.facet !== except)
    .map((page) => ({
      href: page.path,
      label: JOB_FACETS[page.facet].heading,
      count: page.projection.data.jobs.length,
    }));
}

/** Title, description and canonical; listed in search only above the page's minimum. */
export function facetMetadata(page: JobFacetPage): Metadata {
  const metadata = jobCollectionMetadata(
    page.projection,
    jobFacetTitle(page),
    jobFacetDescription(page),
    page.path,
  );
  return {
    ...metadata,
    robots: { index: page.projection.data.collection.indexable, follow: true },
  };
}

export function FacetJobsPage({
  page,
  links,
  linksTitle,
  trail = [],
}: {
  page: JobFacetPage;
  links: readonly IndexLink[];
  linksTitle: string;
  trail?: readonly BreadcrumbStep[];
}) {
  const answers = jobFacetAnswers(page);
  const heading = jobFacetHeading(page);
  const namesRoles = page.projection.data.jobs.some((job) => job.occupation);
  return (
    <JobCollectionPage
      title={heading}
      description={`${jobFacetSummary(page)} ${jobFacetBasis(page.facet)}`}
      projection={page.projection}
      canonicalPath={page.path}
      photo={page.town ? <PlacePhoto place={page.town.slug} /> : null}
      trail={trail}
      more={
        <>
          <IndexAnswers
            title={`${heading}: common questions`}
            answers={answers}
          />
          <IndexLinks title={linksTitle} links={links} />
          {namesRoles ? <OnetAttribution /> : null}
        </>
      }
      structuredData={[hiringFaqPage(answers, `${SITE_URL}${page.path}`)]}
    />
  );
}

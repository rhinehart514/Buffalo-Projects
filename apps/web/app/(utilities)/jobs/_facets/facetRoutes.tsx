import "server-only";

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getFacetPage,
  getTownPage,
  indexableFacetLinks,
} from "./FacetJobsPage";

import type { IndexLink } from "@/components/patterns/IndexPage";
import { locationJobsPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobCollectionSlugs } from "@/queries/jobCollections";
import {
  JOB_FACETS,
  type JobFacet,
  type JobFacetPage,
  type TownFacet,
} from "@/queries/jobFacets";

function metadataFor(page: JobFacetPage | null): Metadata {
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

/** The Buffalo-wide page for one facet, `/jobs/<facet>`. */
export function facetRoute(
  facet: JobFacet,
  leadingLinks: readonly IndexLink[] = [],
) {
  return {
    generateMetadata: async (): Promise<Metadata> =>
      metadataFor(await getFacetPage(facet)),
    Page: async () => {
      const page = await getFacetPage(facet);
      if (!page) {
        notFound();
      }
      return (
        <FacetJobsPage
          page={page}
          linksTitle="More ways to browse Buffalo jobs"
          links={[
            ...leadingLinks,
            ...(await indexableFacetLinks(facet)),
            { href: "/jobs?show=new", label: "New jobs this week" },
          ]}
        />
      );
    },
  };
}

interface TownProps {
  params: Promise<{ town: string }>;
}

/** One town's page for a facet, `/jobs/<facet>/<town>`. */
export function townFacetRoute(facet: TownFacet) {
  const { heading, path } = JOB_FACETS[facet];
  return {
    generateMetadata: async ({ params }: TownProps): Promise<Metadata> => {
      const { town } = await params;
      return metadataFor(await getTownPage(facet, town));
    },
    Page: async ({ params }: TownProps) => {
      const { town } = await params;
      const page = await getTownPage(facet, town);
      if (!page) {
        // A town whose openings of this kind all closed: its own jobs page, if any.
        if (
          listJobCollectionSlugs(
            "location",
            await readBuffaloNowProjection(),
          ).includes(town)
        ) {
          redirect(locationJobsPath(town));
        }
        notFound();
      }
      const label = page.town?.label ?? town;
      return (
        <FacetJobsPage
          page={page}
          linksTitle={`More jobs in ${label}`}
          links={[
            { href: locationJobsPath(town), label: `All jobs in ${label}` },
            { href: path, label: `${heading} across Buffalo & WNY` },
            ...(await indexableFacetLinks(facet)),
          ]}
          trail={[
            {
              name: `${heading} in Buffalo and Western New York`,
              url: `${SITE_URL}${path}`,
            },
          ]}
        />
      );
    },
  };
}

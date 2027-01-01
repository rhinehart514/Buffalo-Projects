import "server-only";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getFacetPage,
  indexableFacetLinks,
} from "./FacetJobsPage";

import type { IndexLink } from "@/components/patterns/IndexPage";
import type { JobFacet, JobFacetPage } from "@/queries/jobFacets";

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

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getFacetPage,
  indexableFacetLinks,
} from "../_facets/FacetJobsPage";
// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

export function generateMetadata(): Metadata {
  const page = getFacetPage("no-degree");
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default function NoDegreeJobsPage() {
  const page = getFacetPage("no-degree");
  if (!page) {
    notFound();
  }
  return (
    <FacetJobsPage
      page={page}
      linksTitle="More ways to browse Buffalo jobs"
      links={[
        ...indexableFacetLinks("no-degree"),
        { href: "/new-this-week", label: "New jobs this week" },
      ]}
    />
  );
}

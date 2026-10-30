import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getFacetPage,
  indexableFacetLinks,
} from "../_facets/FacetJobsPage";
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  const page = getFacetPage("part-time");
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default function PartTimeJobsPage() {
  const page = getFacetPage("part-time");
  if (!page) {
    notFound();
  }
  return (
    <FacetJobsPage
      page={page}
      linksTitle="More ways to browse Buffalo jobs"
      links={[
        ...indexableFacetLinks("part-time"),
        { href: "/new-this-week", label: "New jobs this week" },
      ]}
    />
  );
}

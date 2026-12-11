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
  const page = getFacetPage("tech");
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default function TechJobsPage() {
  const page = getFacetPage("tech");
  if (!page) {
    notFound();
  }
  return (
    <FacetJobsPage
      page={page}
      linksTitle="More ways to browse Buffalo jobs"
      links={[
        { href: "/jobs/entry-level-it", label: "Entry-level IT jobs" },
        { href: "/reports/tech-hiring-pulse", label: "WNY tech hiring report" },
        ...indexableFacetLinks("tech"),
        { href: "/new-this-week", label: "New jobs this week" },
      ]}
    />
  );
}

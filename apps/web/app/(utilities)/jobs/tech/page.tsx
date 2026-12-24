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

export async function generateMetadata(): Promise<Metadata> {
  const page = await getFacetPage("tech");
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default async function TechJobsPage() {
  const page = await getFacetPage("tech");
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
        ...(await indexableFacetLinks("tech")),
        { href: "/jobs?show=new", label: "New jobs this week" },
      ]}
    />
  );
}

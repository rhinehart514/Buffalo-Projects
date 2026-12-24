import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getBuffaloNow,
  getPartTimeTown,
  indexableFacetLinks,
} from "../../_facets/FacetJobsPage";

import { locationJobsPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

interface Props {
  params: Promise<{ town: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Each town page took seconds of CPU at build; with more pages in flight
 * they passed Next's 60-second limit and failed the App Hosting build.
 * Unknown towns still 404 through notFound().
 */
export function generateStaticParams(): Array<{ town: string }> {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, { town }] = await Promise.all([ensureOrganizationRecord(), params]);
  const page = getPartTimeTown(town);
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default async function PartTimeTownJobsPage({ params }: Props) {
  const [, { town }] = await Promise.all([ensureOrganizationRecord(), params]);
  const page = getPartTimeTown(town);
  if (!page) {
    // A town whose part-time openings all closed: its own jobs page, if any.
    if (listJobCollectionSlugs("location", getBuffaloNow()).includes(town)) {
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
        {
          href: "/jobs/part-time",
          label: "Part-time jobs across Buffalo & WNY",
        },
        ...indexableFacetLinks("part-time"),
      ]}
      trail={[
        {
          name: "Part-time jobs in Buffalo and Western New York",
          url: `${SITE_URL}/jobs/part-time`,
        },
      ]}
    />
  );
}

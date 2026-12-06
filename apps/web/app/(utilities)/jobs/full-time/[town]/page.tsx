import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getBuffaloNow,
  getFullTimeTown,
  indexableFacetLinks,
} from "../../_facets/FacetJobsPage";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { listJobCollectionSlugs } from "@/queries/jobCollections";
import { listFullTimeTowns } from "@/queries/jobFacets";

interface Props {
  params: Promise<{ town: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

/** Towns worth prebuilding; any other town with a full-time opening renders on request. */
export function generateStaticParams() {
  return listFullTimeTowns(getBuffaloNow())
    .filter((town) => town.indexable)
    .map((town) => ({ town: town.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, { town }] = await Promise.all([ensureOrganizationRecord(), params]);
  const page = getFullTimeTown(town);
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default async function FullTimeTownJobsPage({ params }: Props) {
  const [, { town }] = await Promise.all([ensureOrganizationRecord(), params]);
  const page = getFullTimeTown(town);
  if (!page) {
    if (listJobCollectionSlugs("location", getBuffaloNow()).includes(town)) {
      redirect(`/jobs/location/${town}`);
    }
    notFound();
  }
  const label = page.town?.label ?? town;
  return (
    <FacetJobsPage
      page={page}
      linksTitle={`More jobs in ${label}`}
      links={[
        { href: `/jobs/location/${town}`, label: `All jobs in ${label}` },
        {
          href: "/jobs/full-time",
          label: "Full-time jobs across Buffalo & WNY",
        },
        ...indexableFacetLinks("full-time"),
      ]}
      trail={[
        {
          name: "Full-time jobs in Buffalo and Western New York",
          url: `${SITE_URL}/jobs/full-time`,
        },
      ]}
    />
  );
}

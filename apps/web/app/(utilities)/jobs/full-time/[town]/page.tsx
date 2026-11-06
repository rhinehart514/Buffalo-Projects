import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import {
  FacetJobsPage,
  facetMetadata,
  getBuffaloNow,
  getFullTimeTown,
  indexableFacetLinks,
} from "../../_facets/FacetJobsPage";

import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { listJobCollectionSlugs } from "@/queries/jobCollections";
import { listFullTimeTowns } from "@/queries/jobFacets";

interface Props {
  params: Promise<{ town: string }>;
}

export const revalidate = 3600;

/** Two demand-backed towns only; five openings required for sitemap inclusion. */
export function generateStaticParams() {
  return listFullTimeTowns(getBuffaloNow())
    .filter((town) => town.indexable)
    .map((town) => ({ town: town.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getFullTimeTown((await params).town);
  return page
    ? facetMetadata(page)
    : { title: "Jobs not found", robots: { index: false, follow: true } };
}

export default async function FullTimeTownJobsPage({ params }: Props) {
  const { town } = await params;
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
        ...indexableFacetLinks(),
      ]}
      trail={[
        {
          name: `Jobs in ${label}`,
          url: `${SITE_URL}/jobs/location/${town}`,
        },
      ]}
    />
  );
}

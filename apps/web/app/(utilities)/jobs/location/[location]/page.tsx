import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

interface Props {
  params: Promise<{ location: string }>;
}

export const revalidate = 3600;

export function generateStaticParams() {
  return listJobCollectionSlugs("location", getBuffaloNowProjection()).map(
    (location) => ({ location }),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { location } = await params;
  const projection = getJobCollection("location", location);
  if (!projection) {
    return { title: "Location jobs not found" };
  }
  const collection = projection.data.collection;
  const title = `Jobs in ${collection.label} | Buffalo Projects`;
  const description = `Browse ${projection.data.jobs.length} current opening${projection.data.jobs.length === 1 ? "" : "s"} in ${collection.label}. Compare local employers and roles, then apply through the original job listing.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function LocationJobsPage({ params }: Props) {
  const { location } = await params;
  const projection = getJobCollection("location", location);
  if (!projection) {
    notFound();
  }
  const collection = projection.data.collection;
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Location"
      title={`Jobs in ${collection.label}`}
      description={`Current openings whose published location includes ${collection.label}. Unknown and remote details stay exactly as the source supplied them.`}
      projection={projection}
      canonicalPath={`/jobs/location/${collection.slug}`}
    />
  );
}

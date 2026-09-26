import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
} from "@/queries/jobCollections";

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
  const projection = getJobCollectionProjection(
    "location",
    location,
    getBuffaloNowProjection(),
  );
  if (!projection) {
    return { title: "Location jobs not found" };
  }
  const collection = projection.data.collection;
  const title = `Jobs in ${collection.label}`;
  const description = `Browse ${projection.data.jobs.length} current opening${projection.data.jobs.length === 1 ? "" : "s"} in ${collection.label}, with source credit and last-checked facts.`;
  const url = `https://buffaloprojects.com/jobs/location/${collection.slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: collection.indexable, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function LocationJobsPage({ params }: Props) {
  const { location } = await params;
  const projection = getJobCollectionProjection(
    "location",
    location,
    getBuffaloNowProjection(),
  );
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

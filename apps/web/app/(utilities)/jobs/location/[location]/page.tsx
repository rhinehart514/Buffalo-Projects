import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import {
  CITY_COLLECTIONS,
  findCollection,
  isIndexableCollection,
} from "@/jobs/publicIndex";

interface Props {
  params: Promise<{ location: string }>;
}

export function generateStaticParams() {
  return CITY_COLLECTIONS.map(({ slug }) => ({ location: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { location } = await params;
  const collection = findCollection(CITY_COLLECTIONS, location);
  if (!collection) {
    return { title: "Location jobs not found" };
  }
  const title = `Jobs in ${collection.label}`;
  const description = `Browse ${collection.jobs.length} current opening${collection.jobs.length === 1 ? "" : "s"} in ${collection.label}, with source credit and last-checked facts.`;
  const url = `https://buffaloprojects.com/jobs/location/${collection.slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: isIndexableCollection(collection), follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects Jobs",
      type: "website",
      locale: "en_US",
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function LocationJobsPage({ params }: Props) {
  const { location } = await params;
  const collection = findCollection(CITY_COLLECTIONS, location);
  if (!collection) {
    notFound();
  }
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Location"
      title={`Jobs in ${collection.label}`}
      description={`Current openings whose published location includes ${collection.label}. Unknown and remote details stay exactly as the source supplied them.`}
      jobs={collection.jobs}
      kind="location"
      canonicalPath={`/jobs/location/${collection.slug}`}
    />
  );
}

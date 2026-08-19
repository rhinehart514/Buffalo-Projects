import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import {
  findCollection,
  formatJobValue,
  isIndexableCollection,
  SECTOR_COLLECTIONS,
} from "@/jobs/publicIndex";

interface Props {
  params: Promise<{ sector: string }>;
}

export function generateStaticParams() {
  return SECTOR_COLLECTIONS.map(({ slug }) => ({ sector: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sector } = await params;
  const collection = findCollection(SECTOR_COLLECTIONS, sector);
  if (!collection) {
    return { title: "Sector jobs not found" };
  }
  const label = formatJobValue(collection.label);
  const title = `${label} jobs in Buffalo and Western New York`;
  const description = `Browse ${collection.jobs.length} current ${label.toLowerCase()} opening${collection.jobs.length === 1 ? "" : "s"} across Buffalo and WNY.`;
  const url = `https://buffaloprojects.com/jobs/sector/${collection.slug}`;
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

export default async function SectorJobsPage({ params }: Props) {
  const { sector } = await params;
  const collection = findCollection(SECTOR_COLLECTIONS, sector);
  if (!collection) {
    notFound();
  }
  const label = formatJobValue(collection.label);
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Sector"
      title={`${label} jobs in Buffalo and WNY`}
      description={`Current ${label.toLowerCase()} openings collected from credited employer, public, and local sources.`}
      jobs={collection.jobs}
      kind="sector"
      canonicalPath={`/jobs/sector/${collection.slug}`}
    />
  );
}

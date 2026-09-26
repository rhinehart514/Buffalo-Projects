import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
} from "@/queries/jobCollections";

interface Props {
  params: Promise<{ sector: string }>;
}

export const revalidate = 3600;

export function generateStaticParams() {
  return listJobCollectionSlugs("sector", getBuffaloNowProjection()).map(
    (sector) => ({ sector }),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sector } = await params;
  const projection = getJobCollectionProjection(
    "sector",
    sector,
    getBuffaloNowProjection(),
  );
  if (!projection) {
    return { title: "Sector jobs not found" };
  }
  const collection = projection.data.collection;
  const label = collection.label;
  const title = `${label} jobs in Buffalo and Western New York`;
  const description = `Browse ${projection.data.jobs.length} current ${label.toLowerCase()} opening${projection.data.jobs.length === 1 ? "" : "s"} across Buffalo and WNY.`;
  const url = `https://buffaloprojects.com/jobs/sector/${collection.slug}`;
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

export default async function SectorJobsPage({ params }: Props) {
  const { sector } = await params;
  const projection = getJobCollectionProjection(
    "sector",
    sector,
    getBuffaloNowProjection(),
  );
  if (!projection) {
    notFound();
  }
  const collection = projection.data.collection;
  const label = collection.label;
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Sector"
      title={`${label} jobs in Buffalo and WNY`}
      description={`Current ${label.toLowerCase()} openings collected from credited employer, public, and local sources.`}
      projection={projection}
      canonicalPath={`/jobs/sector/${collection.slug}`}
    />
  );
}

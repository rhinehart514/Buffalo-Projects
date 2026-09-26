import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  getJobCollectionProjection,
  listJobCollectionSlugs,
} from "@/queries/jobCollections";

interface Props {
  params: Promise<{ employer: string }>;
}

export const revalidate = 3600;

export function generateStaticParams() {
  return listJobCollectionSlugs("employer", getBuffaloNowProjection()).map(
    (employer) => ({ employer }),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { employer } = await params;
  const projection = getJobCollectionProjection(
    "employer",
    employer,
    getBuffaloNowProjection(),
  );
  if (!projection) {
    return { title: "Employer jobs not found" };
  }
  const collection = projection.data.collection;
  const title = `Jobs at ${collection.label} in Buffalo and WNY`;
  const description = `Browse ${projection.data.jobs.length} current ${collection.label} opening${projection.data.jobs.length === 1 ? "" : "s"}, with source credit and last-checked facts.`;
  const url = `https://buffaloprojects.com/jobs/employer/${collection.slug}`;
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

export default async function EmployerJobsPage({ params }: Props) {
  const { employer } = await params;
  const projection = getJobCollectionProjection(
    "employer",
    employer,
    getBuffaloNowProjection(),
  );
  if (!projection) {
    notFound();
  }
  const collection = projection.data.collection;
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Employer"
      title={`Jobs at ${collection.label}`}
      description={`Current openings attributed to ${collection.label}. Buffalo Projects sends every application to the credited listing source.`}
      projection={projection}
      canonicalPath={`/jobs/employer/${collection.slug}`}
    />
  );
}

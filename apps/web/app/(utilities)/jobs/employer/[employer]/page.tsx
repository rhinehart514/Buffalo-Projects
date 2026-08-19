import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import {
  EMPLOYER_COLLECTIONS,
  findCollection,
  isIndexableCollection,
} from "@/jobs/publicIndex";

interface Props {
  params: Promise<{ employer: string }>;
}

export function generateStaticParams() {
  return EMPLOYER_COLLECTIONS.map(({ slug }) => ({ employer: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { employer } = await params;
  const collection = findCollection(EMPLOYER_COLLECTIONS, employer);
  if (!collection) {
    return { title: "Employer jobs not found" };
  }
  const title = `Jobs at ${collection.label} in Buffalo and WNY`;
  const description = `Browse ${collection.jobs.length} current ${collection.label} opening${collection.jobs.length === 1 ? "" : "s"}, with source credit and last-checked facts.`;
  const url = `https://buffaloprojects.com/jobs/employer/${collection.slug}`;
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

export default async function EmployerJobsPage({ params }: Props) {
  const { employer } = await params;
  const collection = findCollection(EMPLOYER_COLLECTIONS, employer);
  if (!collection) {
    notFound();
  }
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Employer"
      title={`Jobs at ${collection.label}`}
      description={`Current openings attributed to ${collection.label}. Buffalo Projects sends every application to the credited listing source.`}
      jobs={collection.jobs}
      kind="employer"
      canonicalPath={`/jobs/employer/${collection.slug}`}
    />
  );
}

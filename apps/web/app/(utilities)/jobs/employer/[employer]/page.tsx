import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";

import { employerDaysListed } from "@/changes/jobHistoryLedger";
import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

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
  const projection = getJobCollection("employer", employer);
  if (!projection) {
    return { title: "Employer jobs not found" };
  }
  const collection = projection.data.collection;
  const careers = `${collection.label} Jobs & Careers`;
  const title =
    careers.length <= TITLE_LIMIT ? careers : `${collection.label} Jobs`;
  const description = `Browse ${projection.data.jobs.length} current ${collection.label} opening${projection.data.jobs.length === 1 ? "" : "s"}. Review role locations and requirements, then apply through the original job listing.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function EmployerJobsPage({ params }: Props) {
  const { employer } = await params;
  const projection = getJobCollection("employer", employer);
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
      daysListed={employerDaysListed(collection.slug)}
    />
  );
}

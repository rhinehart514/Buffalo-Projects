import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CollectionAnswers } from "../../_components/CollectionAnswers";
import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  getJobCollection,
  jobCollectionMetadata,
  topEmployers,
} from "../../_lib/collections";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { collectionAnswers } from "@/queries/collectionAnswers";
import { hiringFaqPage } from "@/queries/employerCareers";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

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
  await ensureOrganizationRecord();
  const { sector } = await params;
  const projection = getJobCollection("sector", sector);
  if (!projection) {
    return publicPageMetadata({ title: "Sector jobs not found" });
  }
  const collection = projection.data.collection;
  const label = collection.label;
  const title = `${label === "Technology" ? "Tech" : label} Jobs in Buffalo & WNY`;
  const count = projection.data.jobs.length;
  const employers = topEmployers(projection);
  const description = `${count.toLocaleString("en-US")} current ${label.toLowerCase()} opening${count === 1 ? "" : "s"} across Buffalo and WNY${
    employers.length === 1
      ? `, all from ${employers[0]}`
      : employers.length > 1
        ? ` from ${projection.data.facts.employers} employers, including ${employers.join(", ")}`
        : ""
  }. Apply through each original listing.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function SectorJobsPage({ params }: Props) {
  await ensureOrganizationRecord();
  const { sector } = await params;
  const projection = getJobCollection("sector", sector);
  if (!projection) {
    notFound();
  }
  const collection = projection.data.collection;
  const label = collection.label;
  const canonicalPath = `/jobs/sector/${collection.slug}`;
  const answers = collectionAnswers(
    projection,
    `in ${label.toLowerCase()} in Buffalo`,
  );
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Sector"
      title={`${label} jobs in Buffalo and WNY`}
      description={`Current ${label.toLowerCase()} openings collected from credited employer, public, and local sources.`}
      projection={projection}
      canonicalPath={canonicalPath}
      intro={
        <CollectionAnswers
          title={`${label} jobs: common questions`}
          answers={answers}
        />
      }
      structuredData={
        answers.length
          ? [
              hiringFaqPage(
                answers,
                `https://buffaloprojects.com${canonicalPath}`,
              ),
            ]
          : []
      }
    />
  );
}

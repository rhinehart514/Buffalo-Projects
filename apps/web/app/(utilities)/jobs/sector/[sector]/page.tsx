import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  collectionHeading,
  getJobCollection,
  jobCollectionMetadata,
  topEmployers,
} from "../../_lib/collections";

import { IndexAnswers } from "@/components/patterns/IndexPage";
import { counted } from "@/lib/counted";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { collectionAnswers } from "@/queries/collectionAnswers";
import { hiringFaqPage } from "@/queries/employerCareers";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

interface Props {
  params: Promise<{ sector: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

export function generateStaticParams() {
  return listJobCollectionSlugs("sector", getBuffaloNowProjection()).map(
    (sector) => ({ sector }),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, { sector }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  const projection = getJobCollection("sector", sector);
  if (!projection) {
    return publicPageMetadata({ title: "Sector jobs not found" });
  }
  const collection = projection.data.collection;
  const label = collection.label;
  const title = `${label === "Technology" ? "Tech" : label} Jobs in Buffalo & WNY`;
  const count = projection.data.jobs.length;
  const employers = topEmployers(projection);
  const description = `${counted(count, `current ${label.toLowerCase()} opening`)} across Buffalo and WNY${
    employers.length === 1
      ? `, all from ${employers[0]}`
      : employers.length > 1
        ? ` from ${projection.data.facts.employers} employers, including ${employers.join(", ")}`
        : ""
  }. Apply through each original listing.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function SectorJobsPage({ params }: Props) {
  const [, { sector }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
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
      title={collectionHeading(projection)}
      description={`Current ${label.toLowerCase()} openings collected from credited employer, public, and local sources.`}
      projection={projection}
      canonicalPath={canonicalPath}
      more={
        <IndexAnswers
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

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CollectionAnswers } from "../../_components/CollectionAnswers";
import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  getJobCollection,
  jobCollectionMetadata,
  topEmployers,
} from "../../_lib/collections";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { collectionAnswers } from "@/queries/collectionAnswers";
import { hiringFaqPage } from "@/queries/employerCareers";
import {
  type JobCollectionProjection,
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

/** "Getzville, NY" when nearly every opening there says New York, as searchers type it. */
function placeName(projection: JobCollectionProjection): string {
  const { collection, jobs } = projection.data;
  const inNewYork = jobs.filter((job) =>
    /,\s*(?:NY|New York)\b/u.test(job.location ?? ""),
  ).length;
  return jobs.length > 0 && inNewYork / jobs.length >= 0.9
    ? `${collection.label}, NY`
    : collection.label;
}

/** States the schedule split from each source's employment type, never a guess. */
function locationSummary(projection: JobCollectionProjection): string {
  const { jobs, facts } = projection.data;
  const count = jobs.length.toLocaleString("en-US");
  const place = placeName(projection);
  const plural = jobs.length === 1 ? "" : "s";
  const openings =
    facts.fullTime === jobs.length
      ? `${count} current full-time opening${plural} in ${place}.`
      : facts.partTime === jobs.length
        ? `${count} current part-time opening${plural} in ${place}.`
        : facts.fullTime || facts.partTime
          ? `${count} current opening${plural} in ${place}: ${facts.fullTime} full-time, ${facts.partTime} part-time.`
          : `${count} current opening${plural} in ${place}.`;
  const employers = topEmployers(projection);
  return `${openings} ${
    employers.length === 1
      ? `All from ${employers[0]}.`
      : `Employers include ${employers.join(", ")}.`
  }`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { location } = await params;
  const projection = getJobCollection("location", location);
  if (!projection) {
    return { title: "Location jobs not found" };
  }
  const count = projection.data.jobs.length;
  const title = `Jobs in ${placeName(projection)}: ${count.toLocaleString("en-US")} opening${count === 1 ? "" : "s"}`;
  const description = `${locationSummary(projection)} Apply through each original listing.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function LocationJobsPage({ params }: Props) {
  const { location } = await params;
  const projection = getJobCollection("location", location);
  if (!projection) {
    notFound();
  }
  const collection = projection.data.collection;
  const canonicalPath = `/jobs/location/${collection.slug}`;
  const answers = collectionAnswers(projection, `in ${placeName(projection)}`);
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Location"
      title={`Jobs in ${placeName(projection)}`}
      description={`${locationSummary(projection)} Listed where the published location includes ${collection.label}; unknown and remote details stay exactly as the source supplied them.`}
      projection={projection}
      canonicalPath={canonicalPath}
      intro={
        <CollectionAnswers
          title={`Jobs in ${placeName(projection)}: common questions`}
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

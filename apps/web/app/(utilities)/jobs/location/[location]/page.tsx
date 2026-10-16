import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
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

function topEmployers(projection: JobCollectionProjection): string[] {
  const counts = new Map<string, number>();
  for (const job of projection.data.jobs) {
    counts.set(job.employer, (counts.get(job.employer) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
    )
    .slice(0, 3)
    .map(([employer]) => employer);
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
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Location"
      title={`Jobs in ${placeName(projection)}`}
      description={`${locationSummary(projection)} Listed where the published location includes ${collection.label}; unknown and remote details stay exactly as the source supplied them.`}
      projection={projection}
      canonicalPath={`/jobs/location/${collection.slug}`}
    />
  );
}

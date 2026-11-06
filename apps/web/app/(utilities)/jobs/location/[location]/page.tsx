import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CollectionAnswers } from "../../_components/CollectionAnswers";
import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  type HubLink,
  JobHubLinks,
  OnetAttribution,
} from "../../_facets/FacetJobsPage";
import {
  getJobCollection,
  jobCollectionMetadata,
  topEmployers,
} from "../../_lib/collections";

import { publicPageMetadata } from "@/lib/publicPages";
import {
  type BuffaloNowProjection,
  getBuffaloNowProjection,
} from "@/queries/buffaloNow";
import { collectionAnswers } from "@/queries/collectionAnswers";
import { hiringFaqPage } from "@/queries/employerCareers";
import {
  type JobCollectionProjection,
  listJobCollectionSlugs,
} from "@/queries/jobCollections";
import {
  listEmployerTownLinks,
  listIndexableTownHubs,
  listPartTimeTowns,
  townJobsTitle,
  townPlaceName,
} from "@/queries/jobFacets";

interface Props {
  params: Promise<{ location: string }>;
}

export const revalidate = 3600;

export function generateStaticParams() {
  return listJobCollectionSlugs("location", getBuffaloNowProjection()).map(
    (location) => ({ location }),
  );
}

function placeName(projection: JobCollectionProjection): string {
  const { collection, jobs } = projection.data;
  return townPlaceName(collection.label, jobs);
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
    return publicPageMetadata({ title: "Location jobs not found" });
  }
  const title = townJobsTitle(projection);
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
  const buffaloNow = getBuffaloNowProjection();
  const place = placeName(projection);
  const answers = collectionAnswers(projection, `in ${place}`, {
    roles: true,
  });
  return (
    <JobCollectionPage
      eyebrow="Buffalo Projects / Jobs / Location"
      title={`Jobs in ${place}`}
      description={`${locationSummary(projection)} Listed where the posting's location names ${collection.label}.`}
      projection={projection}
      canonicalPath={canonicalPath}
      intro={
        <>
          <CollectionAnswers
            title={`Jobs in ${place}: common questions`}
            answers={answers}
          />
          <JobHubLinks
            title={`Hiring in ${collection.label}`}
            links={townHubLinks(collection.slug, collection.label, buffaloNow)}
          />
        </>
      }
      after={
        <>
          <JobHubLinks
            title="Jobs in other towns"
            links={listIndexableTownHubs(buffaloNow)
              .filter((town) => town.slug !== collection.slug)
              .map((town) => ({
                href: town.path,
                label: town.label,
                count: town.count,
              }))}
          />
          {projection.data.jobs.some((job) => job.occupation) ? (
            <OnetAttribution />
          ) : null}
        </>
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

/**
 * The narrower pages under this town: its part-time page and each employer's
 * page for the town, when search engines may list them. They link back here,
 * so the town page sits above them.
 */
function townHubLinks(
  slug: string,
  label: string,
  buffaloNow: BuffaloNowProjection,
): readonly HubLink[] {
  const partTime = listPartTimeTowns(buffaloNow).find(
    (town) => town.slug === slug && town.indexable,
  );
  return [
    ...(partTime
      ? [
          {
            href: partTime.path,
            label: `Part-time jobs in ${label}`,
            count: partTime.count,
          },
        ]
      : []),
    ...listEmployerTownLinks(slug, buffaloNow).map((link) => ({
      ...link,
      label: `${link.label} jobs in ${label}`,
    })),
  ];
}

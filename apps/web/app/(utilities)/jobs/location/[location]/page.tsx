import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  indexableFacetLinks,
  OnetAttribution,
} from "../../_facets/FacetJobsPage";
import {
  collectionHeading,
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";

import { IndexAnswers, IndexLinks } from "@/components/patterns/IndexPage";
import { locationJobsPath } from "@/lib/pagePaths";
import { publicPageUrl, publicPageMetadata } from "@/lib/publicPages";
import { PlacePhoto } from "@/places/PlacePhoto";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  collectionAnswers,
  collectionSummary,
} from "@/queries/collectionAnswers";
import { hiringFaqPage, placeName } from "@/queries/employerCareers";
import { type JobCollectionProjection } from "@/queries/jobCollections";
import { listIndexableTownHubs, townJobsTitle } from "@/queries/jobFacets";

interface Props {
  params: Promise<{ location: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ location: string }> {
  return [];
}

function townPlace(projection: JobCollectionProjection): string {
  const { collection, jobs } = projection.data;
  return placeName(collection.label, jobs);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { location } = await params;
  const projection = await getJobCollection("location", location);
  if (!projection) {
    return publicPageMetadata({ title: "Location jobs not found" });
  }
  const title = townJobsTitle(projection);
  const description = `${projection.data.jobs.length.toLocaleString("en-US")} current openings in ${townPlace(projection)} from ${projection.data.facts.employers.toLocaleString("en-US")} ${projection.data.facts.employers === 1 ? "employer" : "employers"}. Compare full-time and part-time openings, employer-posted pay and apply at source.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function LocationJobsPage({ params }: Props) {
  const { location } = await params;
  const projection = await getJobCollection("location", location);
  if (!projection) {
    notFound();
  }
  const collection = projection.data.collection;
  const canonicalPath = locationJobsPath(collection.slug);
  const buffaloNow = await readBuffaloNowProjection();
  const place = townPlace(projection);
  const answers = collectionAnswers(projection, `in ${place}`, {
    roles: true,
  });
  return (
    <JobCollectionPage
      title={await collectionHeading(projection)}
      description={`${collectionSummary(projection)} Listed where the posting's location names ${collection.label}.`}
      projection={projection}
      canonicalPath={canonicalPath}
      photo={<PlacePhoto place={collection.slug} />}
      more={
        <>
          <IndexAnswers
            title={`Jobs in ${place}: common questions`}
            answers={answers}
          />
          <IndexLinks
            title="Across Buffalo and WNY"
            links={await indexableFacetLinks()}
          />
          <IndexLinks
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
          ? [hiringFaqPage(answers, publicPageUrl(canonicalPath))]
          : []
      }
    />
  );
}

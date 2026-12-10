import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  indexableFacetLinks,
  OnetAttribution,
} from "../../_facets/FacetJobsPage";
import {
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";

import {
  IndexAnswers,
  type IndexLink,
  IndexLinks,
} from "@/components/patterns/IndexPage";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { PlacePhoto } from "@/places/PlacePhoto";
import {
  type BuffaloNowProjection,
  getBuffaloNowProjection,
} from "@/queries/buffaloNow";
import {
  collectionAnswers,
  collectionEmployerLinks,
  collectionSummary,
} from "@/queries/collectionAnswers";
import { hiringFaqPage } from "@/queries/employerCareers";
import { type JobCollectionProjection } from "@/queries/jobCollections";
import {
  listEmployerTownLinks,
  listIndexableTownHubs,
  listPartTimeTowns,
  listFullTimeTowns,
  townJobsTitle,
  townPlaceName,
} from "@/queries/jobFacets";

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

function placeName(projection: JobCollectionProjection): string {
  const { collection, jobs } = projection.data;
  return townPlaceName(collection.label, jobs);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, { location }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  const projection = getJobCollection("location", location);
  if (!projection) {
    return publicPageMetadata({ title: "Location jobs not found" });
  }
  const title = townJobsTitle(projection);
  const description = `${projection.data.jobs.length.toLocaleString("en-US")} current openings in ${placeName(projection)} from ${projection.data.facts.employers.toLocaleString("en-US")} ${projection.data.facts.employers === 1 ? "employer" : "employers"}. Compare full-time and part-time openings, employer-posted pay and apply at source.`;
  return jobCollectionMetadata(projection, title, description);
}

export default async function LocationJobsPage({ params }: Props) {
  const [, { location }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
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
      title={`Jobs in ${place}`}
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
            title="Employers with the most openings"
            links={collectionEmployerLinks(projection.data.jobs)}
          />
          <IndexLinks
            title={`Hiring in ${collection.label}`}
            links={townHubLinks(collection.slug, collection.label, buffaloNow)}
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

/** This town's part-time and full-time pages, when search engines may list them. */
function scheduleLinks(
  slug: string,
  label: string,
  buffaloNow: BuffaloNowProjection,
): readonly IndexLink[] {
  return [
    { word: "Part-time", towns: listPartTimeTowns(buffaloNow) },
    { word: "Full-time", towns: listFullTimeTowns(buffaloNow) },
  ].flatMap(({ word, towns }) =>
    towns
      .filter((town) => town.slug === slug && town.indexable)
      .map((town) => ({
        href: town.path,
        label: `${word} jobs in ${label}`,
        count: town.count,
      })),
  );
}

/**
 * The narrower pages under this town: each employer's page for the town, when
 * search engines may list it, and the Buffalo-wide pages. They link back here,
 * so the town page sits above them.
 */
function townHubLinks(
  slug: string,
  label: string,
  buffaloNow: BuffaloNowProjection,
): readonly IndexLink[] {
  return [
    ...scheduleLinks(slug, label, buffaloNow),
    ...indexableFacetLinks()
      .filter((link) => !link.href?.endsWith("part-time"))
      .map((link) => ({
        ...link,
        label: `${link.label} across Buffalo & WNY`,
      })),
    ...listEmployerTownLinks(slug, buffaloNow).map((link) => ({
      ...link,
      label: `${link.label} jobs in ${label}`,
    })),
  ];
}

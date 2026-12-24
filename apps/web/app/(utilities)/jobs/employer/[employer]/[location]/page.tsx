import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { JobCollectionPage } from "../../../_components/JobCollectionPage";
import { jobCollectionMetadata } from "../../../_lib/collections";
import {
  EmployerHiring,
  OpeningsByStore,
} from "../../_components/EmployerHiring";

import { possessive } from "@/jobs/listingTrust";
import { employerJobsPath } from "@/lib/pagePaths";
import { publicPageMetadata } from "@/lib/publicPages";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  employerHiringFacts,
  employerLocationDescription,
  employerLocationPath,
  employerLocationTitle,
  getEmployerLocationCollection,
  hiringAnswers,
  hiringFaqPage,
  storeBreakdown,
} from "@/queries/employerCareers";

interface Props {
  params: Promise<{ employer: string; location: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

// Share computation between metadata and rendering, without caching across requests.
const getCollection = cache((employer: string, location: string) =>
  getEmployerLocationCollection(employer, location, getBuffaloNowProjection()),
);

/** Pages worth prebuilding; any other town an employer lists renders on request. */
/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{
  employer: string;
  location: string;
}> {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, { employer, location }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  const found = getCollection(employer, location);
  if (!found) {
    return publicPageMetadata({ title: "Employer jobs not found" });
  }
  const { projection, town } = found;
  const facts = employerHiringFacts(employer, projection);
  return jobCollectionMetadata(
    projection,
    employerLocationTitle(facts.employer, town.place, town.label, facts.count),
    employerLocationDescription(facts, town.place),
    employerLocationPath(employer, location),
  );
}

export default async function EmployerLocationJobsPage({ params }: Props) {
  const [, { employer, location }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  const found = getCollection(employer, location);
  if (!found) {
    notFound();
  }
  const { projection, town, employer: hub } = found;
  const label = hub.data.collection.label;
  const canonicalPath = employerLocationPath(employer, location);
  const facts = employerHiringFacts(employer, projection);
  const answers = hiringAnswers(facts, town.place);
  const stores = storeBreakdown(projection.data.jobs, hub.data.jobs);
  const hubFacts = employerHiringFacts(employer, hub);
  const otherTowns = hubFacts.towns.filter(
    (other) => other.slug !== location && other.employerTownPath,
  );
  const townPath = projection.data.jobs.find(
    (job) => job.locationPath,
  )?.locationPath;
  return (
    <JobCollectionPage
      title={`${label} jobs in ${town.place}`}
      description={`${facts.count.toLocaleString("en-US")} of ${possessive(label)} ${hubFacts.count.toLocaleString("en-US")} current openings are in ${town.label}. Each one links straight to the employer's own application.`}
      projection={projection}
      canonicalPath={canonicalPath}
      trail={[
        {
          name: `${label} careers`,
          url: `${SITE_URL}${employerJobsPath(employer)}`,
        },
      ]}
      more={
        <>
          <EmployerHiring
            facts={facts}
            answers={answers}
            towns={otherTowns}
            townsTitle={`${label} jobs in other towns`}
            links={[
              {
                href: employerJobsPath(employer),
                label: `All ${label} jobs`,
              },
              ...(townPath
                ? [{ href: townPath, label: `All jobs in ${town.label}` }]
                : []),
            ]}
          />
          {stores ? (
            <OpeningsByStore employer={label} breakdown={stores} />
          ) : null}
        </>
      }
      structuredData={[hiringFaqPage(answers, `${SITE_URL}${canonicalPath}`)]}
    />
  );
}

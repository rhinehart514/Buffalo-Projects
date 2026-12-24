import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  collectionHeading,
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";
import {
  EmployerHiring,
  employerPageTowns,
  OpeningsByStore,
} from "../_components/EmployerHiring";
import { UnreadEmployer } from "../_components/UnreadEmployer";

import { organizationPathForEmployer } from "@/composition/employerOrganization";
import { employerDaysListed } from "@/jobs/history/jobHistoryLedger";
import { counted } from "@/lib/counted";
import { employerJobsPath } from "@/lib/pagePaths";
import { publicPageUrl, publicPageMetadata } from "@/lib/publicPages";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import {
  employerCareersDescription,
  employerCareersTitle,
  employerHiringFacts,
  hiringAnswers,
  hiringFaqPage,
  storeBreakdown,
} from "@/queries/employerCareers";
import { unreadEmployerSource } from "@/search/jobs/jobSearchService";

interface Props {
  params: Promise<{ employer: string }>;
}

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ employer: string }> {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [, { employer }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  const projection = getJobCollection("employer", employer);
  if (!projection) {
    const unread = unreadEmployerSource(employer);
    return unread
      ? publicPageMetadata({
          title: `${unread.organization} careers`,
          description: `We couldn’t read ${unread.organization}’s openings recently, so none are listed. Check its own careers site.`,
          robots: { index: false, follow: true },
        })
      : publicPageMetadata({ title: "Employer jobs not found" });
  }
  const facts = employerHiringFacts(employer, projection);
  return jobCollectionMetadata(
    projection,
    employerCareersTitle(facts.employer, facts.count),
    employerCareersDescription(facts),
  );
}

export default async function EmployerJobsPage({ params }: Props) {
  const [, { employer }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  const projection = getJobCollection("employer", employer);
  if (!projection) {
    const unread = unreadEmployerSource(employer);
    if (unread) {
      return <UnreadEmployer source={unread} />;
    }
    notFound();
  }
  // Where the employer's Organization page lists every opening this one
  // does, the two link to each other. This page keeps its own address: it is
  // what "<employer> careers" searches land on, and a permanent redirect
  // can't be taken back once search engines cache it.
  const organizationPath = await organizationPathForEmployer(employer);
  const collection = projection.data.collection;
  const organization = organizationPath
    ? {
        slug: decodeURIComponent(
          organizationPath.slice("/organizations/".length),
        ),
        displayName: collection.label,
      }
    : null;
  const canonicalPath = employerJobsPath(collection.slug);
  const facts = employerHiringFacts(collection.slug, projection);
  const answers = hiringAnswers(facts);
  const stores = storeBreakdown(projection.data.jobs);
  return (
    <JobCollectionPage
      title={collectionHeading(projection)}
      description={`${counted(facts.count, `current ${collection.label} opening`)} in Buffalo and Western New York. Each one links straight to the employer's own application.`}
      projection={projection}
      canonicalPath={canonicalPath}
      organization={organization}
      daysListed={employerDaysListed(collection.slug)}
      more={
        <>
          <EmployerHiring
            facts={facts}
            answers={answers}
            towns={employerPageTowns(facts.towns)}
            townsTitle={`${collection.label} jobs by town`}
          />
          {stores ? (
            <OpeningsByStore employer={collection.label} breakdown={stores} />
          ) : null}
        </>
      }
      structuredData={[hiringFaqPage(answers, publicPageUrl(canonicalPath))]}
    />
  );
}

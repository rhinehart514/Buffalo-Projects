import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { JobCollectionPage } from "../../_components/JobCollectionPage";
import {
  collectionHeading,
  getJobCollection,
  jobCollectionMetadata,
} from "../../_lib/collections";
import { UnreadEmployer } from "../_components/UnreadEmployer";

import { organizationPathForEmployer } from "@/composition/employerOrganization";
import { employerDaysListed } from "@/jobs/history/jobHistoryLedger";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { counted } from "@/lib/counted";
import { employerJobsPath } from "@/lib/pagePaths";
import { publicPageUrl, publicPageMetadata } from "@/lib/publicPages";
import {
  employerCareersDescription,
  employerCareersTitle,
  employerHiringFacts,
  hiringAnswers,
  hiringFaqPage,
} from "@/queries/employerCareers";
import { EmployerHiring } from "@/queries/EmployerHiring";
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
  const { employer } = await params;
  const projection = await getJobCollection("employer", employer);
  if (!projection) {
    const unread = unreadEmployerSource(employer, {
      snapshot: await readJobsSnapshot(),
    });
    return unread
      ? publicPageMetadata({
          title: `${unread.organization} careers`,
          description: `We couldn’t read ${unread.organization}’s openings recently, so none are listed. Check its own careers site.`,
          robots: { index: false, follow: true },
        })
      : publicPageMetadata({ title: "Employer jobs not found" });
  }
  const facts = employerHiringFacts(projection);
  return jobCollectionMetadata(
    projection,
    employerCareersTitle(facts.employer, facts.count),
    employerCareersDescription(facts),
  );
}

export default async function EmployerJobsPage({ params }: Props) {
  const { employer } = await params;
  const projection = await getJobCollection("employer", employer);
  if (!projection) {
    const unread = unreadEmployerSource(employer, {
      snapshot: await readJobsSnapshot(),
    });
    if (unread) {
      return <UnreadEmployer source={unread} />;
    }
    notFound();
  }
  // One page per employer: its Organization page, once that lists every
  // opening this one does. Temporary, because it is this page again on a day
  // the Organization page misses one.
  const organizationPath = await organizationPathForEmployer(employer);
  if (organizationPath) {
    redirect(organizationPath);
  }
  const collection = projection.data.collection;
  const canonicalPath = employerJobsPath(collection.slug);
  const facts = employerHiringFacts(projection);
  return (
    <JobCollectionPage
      title={await collectionHeading(projection)}
      description={`${counted(facts.count, `current ${collection.label} opening`)} in Buffalo and Western New York. Each one links straight to the employer's own application.`}
      projection={projection}
      canonicalPath={canonicalPath}
      more={
        <EmployerHiring
          projection={projection}
          daysListed={employerDaysListed(collection.slug)}
        />
      }
      structuredData={[
        hiringFaqPage(hiringAnswers(facts), publicPageUrl(canonicalPath)),
      ]}
    />
  );
}

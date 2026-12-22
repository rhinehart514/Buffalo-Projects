import type { Metadata } from "next";

import { listOrder } from "../_components/JobCollectionPage";

import { ENTRY_LEVEL_IT_PATH, EntryLevelItView } from "./EntryLevelItView";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { findCredential } from "@/jobs/credentials";
import { readPage } from "@/jobs/jobsAddress";
import { MIN_INDEXABLE_COLLECTION_JOBS } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";

interface Props {
  searchParams: Promise<{
    credential?: string | string[];
    page?: string | string[];
  }>;
}

const TITLE = "Entry-Level IT Jobs in Buffalo & WNY | Buffalo Projects";
const HEADING = "Entry-level IT jobs in Buffalo and WNY";
const DESCRIPTION =
  "Help desk, desktop support, and other first IT jobs open now for graduates of Per Scholas, Trocaire, BCAT, Goodwill, Google IT Support, and CompTIA training, with pay when the employer lists it.";
// The full sentence runs past the 160 characters Google shows.
const META_DESCRIPTION =
  "Help desk, desktop support, and other first IT jobs in Buffalo for Per Scholas, Trocaire, BCAT, Goodwill, Google IT Support, and CompTIA grads.";

export function generateMetadata(): Metadata {
  const url = `https://buffaloprojects.com${ENTRY_LEVEL_IT_PATH}`;
  const { total } = getEntryLevelItJobs(
    getPublicJobs(),
    FIRST_SEEN_LEDGER.jobs,
  );
  return publicPageMetadata({
    title: { absolute: TITLE },
    description: META_DESCRIPTION,
    alternates: { canonical: url },
    robots: { index: total >= MIN_INDEXABLE_COLLECTION_JOBS, follow: true },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
      title: TITLE,
      description: META_DESCRIPTION,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: META_DESCRIPTION,
      images: [SITE_SHARE_IMAGE.url],
    },
  });
}

export default async function EntryLevelItJobsPage({ searchParams }: Props) {
  const [, { credential, page }] = await Promise.all([
    ensureOrganizationRecord(),
    searchParams,
  ]);
  // A repeated parameter joins to a slug that matches nothing.
  const selected = credential ? findCredential(String(credential)) : null;
  const data = getEntryLevelItJobs(
    getPublicJobs(),
    FIRST_SEEN_LEDGER.jobs,
    selected,
  );
  const listed = new Set(data.openings.map((opening) => opening.detailPath));
  return (
    <EntryLevelItView
      title={HEADING}
      description={DESCRIPTION}
      data={data}
      jobs={getBuffaloNowProjection()
        .data.jobs.filter((job) => listed.has(job.detailPath))
        .sort(listOrder)}
      page={readPage(String(page ?? ""))}
      checkedAt={PUBLISHED_JOBS_SNAPSHOT.generatedAt}
    />
  );
}

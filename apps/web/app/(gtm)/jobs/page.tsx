import type { Metadata } from "next";

import { JobsScreen } from "./screen";
import { sourceImageFor } from "./source-image";
import type { JobsCoverage, JobsLedgerItem } from "./types";

import { jobPath } from "@/jobs/publicIndex";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
} from "@/jobs/publishedSnapshot";
import type { Compensation } from "@/jobs/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Jobs across Buffalo and Western New York";
const DESCRIPTION =
  "Search a growing index of Buffalo and Western New York openings, or connect the free Buffalo Apply MCP to rank and prepare evidence-backed applications from one resume.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/jobs`,
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/jobs`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

function compareLedgerItems(
  left: JobsLedgerItem,
  right: JobsLedgerItem,
): number {
  return (
    left.sourceName.localeCompare(right.sourceName) ||
    left.title.localeCompare(right.title) ||
    left.id.localeCompare(right.id)
  );
}

function displayCompensation(compensation: Compensation | null): string | null {
  if (!compensation) {
    return null;
  }
  if (compensation.original) {
    return compensation.original;
  }
  const amount = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: compensation.currency ?? "USD",
      maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value);
  const range =
    compensation.min !== null && compensation.max !== null
      ? `${amount(compensation.min)}–${amount(compensation.max)}`
      : compensation.min !== null
        ? `From ${amount(compensation.min)}`
        : compensation.max !== null
          ? `Up to ${amount(compensation.max)}`
          : null;
  return range ? `${range}/${compensation.period}` : null;
}

function toLedgerItem(posting: PublishedJob): JobsLedgerItem {
  const organization =
    posting.source.organization ?? posting.employer ?? "Official source";
  const employer = posting.employer ?? organization;
  return {
    id: posting.id ?? `${posting.sourceId}:${posting.title}`,
    detailPath: jobPath(posting),
    sourceId: posting.sourceId,
    title: posting.title ?? "Untitled opening",
    employer,
    location: posting.location.display ?? posting.location.original,
    pay: displayCompensation(posting.compensation),
    deadline: posting.deadline,
    applicationUrl: posting.applicationUrl ?? posting.url,
    sourceUrl: posting.source.sourceUrl,
    sourceName: organization,
    sourceTier: posting.sourceTier,
    sector: posting.sector,
    opportunityKind: posting.opportunityKind,
    checkedAt: posting.checkedAt,
    image: sourceImageFor(posting.sourceId, employer),
  };
}

export default function JobsPage() {
  const snapshot = PUBLISHED_JOBS_SNAPSHOT;
  const jobs = snapshot.jobs.map(toLedgerItem).sort(compareLedgerItems);
  const coverage: JobsCoverage = {
    activePostingCount: jobs.length,
    seedPostingCount:
      snapshot.coverage.checkedPostingCount +
      snapshot.coverage.retainedPostingCount,
    sourceReportedPostingCount: snapshot.coverage.sourceReportedPostingCount,
    cachedPostingCount: 0,
    healthySourceCount: snapshot.coverage.healthySourceCount,
    staleSourceCount: 0,
    quarantinedSourceCount: snapshot.coverage.retainedSourceCount,
    failedSourceCount: snapshot.coverage.failedSourceCount,
    cacheReadStatus:
      snapshot.coverage.failedSourceCount > 0 ? "failed" : "healthy",
    readAt: snapshot.generatedAt,
  };

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    description: DESCRIPTION,
    numberOfItems: jobs.length,
    itemListElement: jobs.slice(0, 50).map((job, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: job.title,
      url: `${SITE_URL}${job.detailPath}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
      />
      <JobsScreen jobs={jobs} coverage={coverage} />
    </>
  );
}

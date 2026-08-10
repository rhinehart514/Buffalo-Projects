import type { Metadata } from "next";

import { JobsScreen } from "./screen";
import type { JobsCoverage, JobsLedgerItem, JobsSourceImage } from "./types";

import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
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
  "Search a growing index of openings from Buffalo and Western New York employers, 43North startups, public agencies, schools, and programs. New sources are being added toward complete regional coverage.";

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

function imageAlt(kind: string, organization: string): string {
  if (/(?:logo|mark|wordmark|favicon|icon|badge)/i.test(kind)) {
    return `${organization} mark`;
  }
  if (/(?:photo|hero|social|banner|thumbnail)/i.test(kind)) {
    return `${organization} source image`;
  }
  return `${organization} careers image`;
}

function sourceImageFor(
  sourceId: string,
  organization: string,
): JobsSourceImage | null {
  const candidate = JOB_SOURCE_IMAGES.find(
    (entry) => entry.sourceId === sourceId && entry.localPath,
  );
  if (!candidate) {
    return null;
  }

  return {
    localPath: candidate.localPath,
    alt: imageAlt(candidate.kind, organization),
    kind: candidate.kind,
    provenance: candidate.directPublisherRelationship,
    sourceUrl: candidate.imageSourceUrl,
    uncertainty: candidate.uncertainty,
  };
}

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
  return {
    id: posting.id ?? `${posting.sourceId}:${posting.title}`,
    sourceId: posting.sourceId,
    title: posting.title ?? "Untitled opening",
    employer: posting.employer ?? organization,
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
    image: sourceImageFor(posting.sourceId, organization),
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
      url: job.applicationUrl ?? job.sourceUrl ?? undefined,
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

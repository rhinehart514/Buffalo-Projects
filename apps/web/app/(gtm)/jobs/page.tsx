import type { Metadata } from "next";

import { JobsScreen } from "./screen";
import type { JobsCoverage, JobsLedgerItem, JobsSourceImage } from "./types";

import {
  FORTY_THREE_NORTH_JOBS,
  FORTY_THREE_NORTH_METADATA,
  type FortyThreeNorthJob,
} from "@/data/43north-jobs";
import { BUFFALO_JOBS, type BuffaloJobSeed } from "@/data/buffalo-jobs";
import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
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

function sourceName(posting: BuffaloJobSeed): string {
  return posting.source.organization ?? posting.employer ?? "Official source";
}

function checkedAtFor(posting: BuffaloJobSeed, fallback: string): string {
  return posting.checkedAt.trim() || fallback;
}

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

function canonicalListingKey(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`.toLowerCase();
  } catch {
    return null;
  }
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

function toLedgerItem(
  posting: BuffaloJobSeed,
  fallbackCheckedAt: string,
): JobsLedgerItem {
  const organization = sourceName(posting);
  return {
    id: posting.id ?? `${posting.sourceId}:${posting.title}`,
    sourceId: posting.sourceId,
    title: posting.title ?? "Untitled opening",
    employer: posting.employer ?? organization,
    location: posting.location,
    pay: posting.pay,
    deadline: posting.deadline,
    applicationUrl: posting.applicationUrl ?? posting.url,
    sourceUrl: posting.sourceUrl ?? posting.source.sourceUrl,
    sourceName: organization,
    sourceTier: posting.sourceTier,
    sector: posting.sector,
    opportunityKind: posting.opportunityKind,
    checkedAt: checkedAtFor(posting, fallbackCheckedAt),
    image: sourceImageFor(posting.sourceId, organization),
  };
}

function toFortyThreeNorthLedgerItem(
  posting: FortyThreeNorthJob,
): JobsLedgerItem {
  return {
    id: posting.id ?? `43north:${posting.externalId}`,
    sourceId: posting.sourceId,
    title: posting.title ?? "Untitled opening",
    employer: posting.employer ?? "43North company",
    location: posting.location.display ?? posting.location.original,
    pay: displayCompensation(posting.compensation),
    deadline: posting.deadline,
    applicationUrl: posting.applicationUrl ?? posting.url,
    sourceUrl: posting.source.sourceUrl,
    sourceName: "43North",
    sourceTier: posting.sourceTier,
    sector: posting.sector,
    opportunityKind: posting.opportunityKind,
    checkedAt: posting.checkedAt,
    image: sourceImageFor(posting.sourceId, "43North"),
  };
}

export default function JobsPage() {
  const fortyThreeNorthKeys = new Set(
    FORTY_THREE_NORTH_JOBS.flatMap((posting) => [
      canonicalListingKey(posting.url),
      canonicalListingKey(posting.applicationUrl),
    ]).filter((key): key is string => key !== null),
  );
  const seedPostings = BUFFALO_JOBS.filter(
    (posting) => posting.activeAtSource === true,
  ).filter(
    (posting) =>
      ![posting.url, posting.applicationUrl]
        .map(canonicalListingKey)
        .some((key) => key && fortyThreeNorthKeys.has(key)),
  );
  const fallbackCheckedAt =
    [
      ...seedPostings.map((posting) => checkedAtFor(posting, "2026-08-10")),
      FORTY_THREE_NORTH_METADATA.checkedAt,
    ]
      .sort()
      .at(-1) ?? "2026-08-10";
  const jobs = [
    ...FORTY_THREE_NORTH_JOBS.map(toFortyThreeNorthLedgerItem),
    ...seedPostings.map((posting) => toLedgerItem(posting, fallbackCheckedAt)),
  ].sort(compareLedgerItems);
  const coverage: JobsCoverage = {
    activePostingCount: jobs.length,
    seedPostingCount: seedPostings.length,
    sourceReportedPostingCount: FORTY_THREE_NORTH_JOBS.length,
    cachedPostingCount: 0,
    healthySourceCount: 0,
    staleSourceCount: 0,
    quarantinedSourceCount: 0,
    failedSourceCount: 0,
    cacheReadStatus: "empty",
    readAt: FORTY_THREE_NORTH_METADATA.checkedAt,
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

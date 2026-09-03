import { isPostingActiveAtRead } from "@/jobs/activeEvidence";
import type {
  CompensationPeriod,
  CompensationProvenance,
  NormalizedJobPosting,
  OpportunityKind,
  Sector,
  SourceTier,
  WorkMode,
} from "@/jobs/types";
import {
  readPublishedJobSupply,
  type JobSupplyReadMetadata,
} from "@/services/jobSupplyService";

export const JOB_SEARCH_DEFAULT_LIMIT = 20;
export const JOB_SEARCH_MAX_LIMIT = 50;

export const JOB_OPPORTUNITY_KINDS = [
  "job",
  "internship",
  "apprenticeship",
  "civil_service_job",
  "civil_service_exam",
  "training",
  "contract",
  "temporary",
  "unknown",
] as const satisfies readonly OpportunityKind[];

export const JOB_SECTORS = [
  "education",
  "healthcare",
  "public_service",
  "arts_culture",
  "nonprofit_community",
  "finance_insurance",
  "professional_services",
  "technology",
  "manufacturing",
  "construction_trades",
  "energy_utilities",
  "logistics_transportation",
  "retail_hospitality_food",
  "media",
  "training_apprenticeship",
  "multi_sector_board",
  "unknown",
] as const satisfies readonly Sector[];

export const JOB_WORK_MODES = [
  "onsite",
  "hybrid",
  "remote",
  "unknown",
] as const satisfies readonly WorkMode[];

export const JOB_SOURCE_TIERS = [
  "canonical-employer",
  "official-public",
  "official-program",
  "staffing-agency",
  "local-board",
  "secondary",
  "unknown",
] as const satisfies readonly SourceTier[];

export const JOB_COMPENSATION_PERIODS = [
  "hour",
  "day",
  "week",
  "month",
  "year",
  "semester",
  "unknown",
] as const satisfies readonly CompensationPeriod[];

interface CursorKey {
  postedAt: string | null;
  tie: string;
}

export interface JobSearchQuery {
  search: string | null;
  location: string | null;
  opportunityKind: OpportunityKind | null;
  sector: Sector | null;
  workMode: WorkMode | null;
  sourceTier: SourceTier | null;
  minPay: number | null;
  compensationPeriod: CompensationPeriod | null;
  newSince: Date | null;
  cursor: string | null;
  limit: number;
}

export class InvalidJobSearchCursorError extends Error {}

function isPublicUrl(value: string | null | undefined): value is string {
  return Boolean(value && /^https?:\/\//i.test(value));
}

function postingTie(posting: NormalizedJobPosting): string {
  return (
    posting.id ??
    [
      posting.sourceId,
      posting.externalId,
      posting.applicationUrl,
      posting.url,
      posting.title,
    ]
      .map((value) => value ?? "")
      .join("\u001f")
  );
}

function postingCursorKey(posting: NormalizedJobPosting): CursorKey {
  const parsed = posting.postedAt ? new Date(posting.postedAt) : null;
  return {
    postedAt:
      parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
    tie: postingTie(posting),
  };
}

function cursorDate(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

/** Negative means the left posting appears before the right posting. */
function compareCursorKeys(left: CursorKey, right: CursorKey): number {
  const leftDate = cursorDate(left.postedAt);
  const rightDate = cursorDate(right.postedAt);
  if (leftDate !== rightDate) {
    if (leftDate === null) {
      return 1;
    }
    if (rightDate === null) {
      return -1;
    }
    return rightDate - leftDate;
  }
  return left.tie.localeCompare(right.tie);
}

function encodeCursor(posting: NormalizedJobPosting): string {
  return Buffer.from(
    JSON.stringify(postingCursorKey(posting)),
    "utf8",
  ).toString("base64url");
}

function decodeCursor(raw: string | null): CursorKey | null {
  if (raw === null) {
    return null;
  }
  if (raw.length === 0 || raw.length > 512) {
    throw new InvalidJobSearchCursorError("cursor is invalid");
  }

  try {
    const value: unknown = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    );
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("invalid cursor payload");
    }
    const record = value as Record<string, unknown>;
    const postedAt = record["postedAt"];
    const tie = record["tie"];
    if (
      (postedAt !== null && typeof postedAt !== "string") ||
      typeof tie !== "string" ||
      tie.length === 0 ||
      tie.length > 512 ||
      (typeof postedAt === "string" &&
        Number.isNaN(new Date(postedAt).getTime()))
    ) {
      throw new Error("invalid cursor fields");
    }
    return { postedAt, tie };
  } catch {
    throw new InvalidJobSearchCursorError("cursor is invalid");
  }
}

function searchableText(posting: NormalizedJobPosting): string {
  return [
    posting.title,
    posting.employer,
    posting.source.organization,
    posting.location.display,
    posting.location.city,
    posting.location.region,
    posting.location.country,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLowerCase();
}

function locationText(posting: NormalizedJobPosting): string {
  return [
    posting.location.city,
    posting.location.region,
    posting.location.country,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLowerCase();
}

function disclosedPayFloor(posting: NormalizedJobPosting): number | null {
  const compensation = posting.compensation;
  if (compensation?.provenance !== "disclosed") {
    return null;
  }
  return typeof compensation.min === "number" &&
    Number.isFinite(compensation.min)
    ? compensation.min
    : null;
}

function matchesQuery(
  posting: NormalizedJobPosting,
  query: JobSearchQuery,
): boolean {
  if (
    query.search &&
    !searchableText(posting).includes(query.search.toLowerCase())
  ) {
    return false;
  }
  if (
    query.location &&
    !locationText(posting).includes(query.location.toLowerCase())
  ) {
    return false;
  }
  if (
    query.opportunityKind !== null &&
    posting.opportunityKind !== query.opportunityKind
  ) {
    return false;
  }
  if (query.sector !== null && posting.sector !== query.sector) {
    return false;
  }
  if (query.workMode !== null && posting.workMode !== query.workMode) {
    return false;
  }
  if (query.sourceTier !== null && posting.sourceTier !== query.sourceTier) {
    return false;
  }
  if (
    query.compensationPeriod !== null &&
    posting.compensation?.period !== query.compensationPeriod
  ) {
    return false;
  }
  if (query.minPay !== null) {
    const floor = disclosedPayFloor(posting);
    if (floor === null || floor < query.minPay) {
      return false;
    }
  }
  if (query.newSince !== null) {
    const postedAt = posting.postedAt ? new Date(posting.postedAt) : null;
    if (!postedAt || Number.isNaN(postedAt.getTime())) {
      return false;
    }
    if (postedAt.getTime() < query.newSince.getTime()) {
      return false;
    }
  }
  return true;
}

function isPublishableActive(
  posting: NormalizedJobPosting,
  now: Date,
): boolean {
  return Boolean(
    posting.title?.trim() &&
    posting.sourceId.trim() &&
    posting.applicationUrl?.trim() &&
    isPublicUrl(posting.applicationUrl) &&
    isPostingActiveAtRead(posting, now),
  );
}

function publicCompensation(
  compensation: NormalizedJobPosting["compensation"],
) {
  return {
    original: compensation?.original ?? null,
    currency: compensation?.currency ?? null,
    min: compensation?.min ?? null,
    max: compensation?.max ?? null,
    period: compensation?.period ?? ("unknown" as CompensationPeriod),
    provenance:
      compensation?.provenance ?? ("unknown" as CompensationProvenance),
    annualMin: compensation?.annualMin ?? null,
    annualMax: compensation?.annualMax ?? null,
    annualization: compensation?.annualization ?? "not_available",
  };
}

function publicImage(posting: NormalizedJobPosting) {
  const image =
    posting.image.reviewState === "reviewed"
      ? posting.image
      : posting.source.image;
  if (image.reviewState !== "reviewed" || !isPublicUrl(image.url)) {
    return null;
  }
  return {
    url: image.url,
    sourceUrl: isPublicUrl(image.sourceUrl) ? image.sourceUrl : null,
    provenance: image.provenance,
    reviewState: "reviewed" as const,
  };
}

function publicLocation(posting: NormalizedJobPosting) {
  const { city, region, country } = posting.location;
  return {
    display:
      [city, region, country]
        .filter((value): value is string => Boolean(value))
        .join(", ") || null,
    city: city ?? null,
    region: region ?? null,
    country: country ?? null,
    workMode: posting.workMode,
  };
}

export function toPublicJob(posting: NormalizedJobPosting, checkedAt: string) {
  const source = posting.source;
  const location = publicLocation(posting);
  return {
    id: posting.id,
    externalId: posting.externalId,
    sourceId: posting.sourceId,
    title: posting.title,
    employer: posting.employer,
    opportunityKind: posting.opportunityKind,
    sector: posting.sector,
    workMode: posting.workMode,
    employmentType: posting.employmentType,
    sourceTier: posting.sourceTier,
    freshness: posting.freshness,
    checkedAt,
    postedAt: posting.postedAt,
    deadline: posting.deadline,
    url: isPublicUrl(posting.url) ? posting.url : null,
    sourceUrl: isPublicUrl(source.sourceUrl) ? source.sourceUrl : null,
    applicationUrl: posting.applicationUrl,
    location,
    compensation: publicCompensation(posting.compensation),
    image: publicImage(posting),
    source: {
      id: posting.sourceId,
      sourceId: source.sourceId,
      organization: source.organization,
      sourceUrl: isPublicUrl(source.sourceUrl) ? source.sourceUrl : null,
      sourceTier: posting.sourceTier,
      sector: posting.sector,
      geography: location.display,
      platform: source.platform,
      sourceType: source.sourceType,
      careersUrl: isPublicUrl(source.careersUrl) ? source.careersUrl : null,
      verifiedAt: source.verifiedAt,
    },
  };
}

function publicCoverage(
  metadata: JobSupplyReadMetadata,
  activeCount: number,
  matchingCount: number,
  returnedCount: number,
) {
  return {
    checkedAt: metadata.readAt,
    cacheReadStatus: metadata.cacheReadStatus,
    cacheError: metadata.cacheError ? "unavailable" : null,
    cacheDocumentsRead: metadata.cacheDocumentsRead,
    healthySourceCount: metadata.healthySourceCount,
    quarantinedSourceCount: metadata.quarantinedSourceCount,
    failedSourceCount: metadata.failedSourceCount,
    staleSourceCount: metadata.staleSourceCount,
    seedPostingCount: metadata.seedPostingCount,
    cachedPostingCount: metadata.cachedPostingCount,
    activePostingCount: activeCount,
    matchingPostingCount: matchingCount,
    returnedPostingCount: returnedCount,
  };
}

/** Search the same published, active corpus used by the public jobs page. */
export async function searchPublishedJobs(
  query: JobSearchQuery,
  options: { now?: Date } = {},
) {
  const now = options.now ?? new Date();
  const cursor = decodeCursor(query.cursor);
  const supply = await readPublishedJobSupply({ now });
  const activePostings = supply.postings.filter((posting) =>
    isPublishableActive(posting, now),
  );
  const matchingPostings = activePostings
    .filter((posting) => matchesQuery(posting, query))
    .sort((left, right) =>
      compareCursorKeys(postingCursorKey(left), postingCursorKey(right)),
    );
  const afterCursor = cursor
    ? matchingPostings.filter(
        (posting) => compareCursorKeys(postingCursorKey(posting), cursor) > 0,
      )
    : matchingPostings;
  const page = afterCursor.slice(0, query.limit);
  const hasMore = afterCursor.length > page.length;
  const last = page.at(-1);
  const checkedAt = supply.metadata.readAt;

  return {
    jobs: page.map((posting) =>
      toPublicJob(posting, posting.source.verifiedAt ?? checkedAt),
    ),
    pagination: {
      limit: query.limit,
      cursor: cursor ? "provided" : null,
      nextCursor: hasMore && last ? encodeCursor(last) : null,
      hasMore,
      totalMatching: matchingPostings.length,
    },
    coverage: publicCoverage(
      supply.metadata,
      activePostings.length,
      matchingPostings.length,
      page.length,
    ),
  };
}

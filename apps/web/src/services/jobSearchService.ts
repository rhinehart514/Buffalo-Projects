import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import type {
  CompensationPeriod,
  NormalizedJobPosting,
  OpportunityKind,
  Sector,
  SourceTier,
  WorkMode,
} from "@/jobs/schema";
import {
  postingCursorKey,
  cursorDate,
  encodeCursor,
  disclosedPayFloor,
  isPublishableActive,
  toPublicJob,
  type CursorKey,
} from "@/jobs/searchHelpers";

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

function publicCoverage(
  snapshot: PublishedJobsSnapshot,
  activeCount: number,
  matchingCount: number,
  returnedCount: number,
) {
  return {
    checkedAt: snapshot.generatedAt,
    cacheReadStatus: "not-applicable" as const,
    cacheError: null,
    cacheDocumentsRead: 0,
    healthySourceCount: snapshot.coverage.healthySourceCount,
    quarantinedSourceCount: 0,
    failedSourceCount: snapshot.coverage.failedSourceCount,
    staleSourceCount: 0,
    seedPostingCount: 0,
    cachedPostingCount: 0,
    activePostingCount: activeCount,
    matchingPostingCount: matchingCount,
    returnedPostingCount: returnedCount,
  };
}

/** Search the same published, active corpus used by the public jobs page. */
// Keep rejected-promise errors for callers even though snapshot reads are synchronous.
// eslint-disable-next-line @typescript-eslint/require-await
export async function searchPublishedJobs(
  query: JobSearchQuery,
  options: { now?: Date; snapshot?: PublishedJobsSnapshot } = {},
) {
  const now = options.now ?? new Date();
  const snapshot = options.snapshot ?? PUBLISHED_JOBS_SNAPSHOT;
  const cursor = decodeCursor(query.cursor);
  const activePostings = snapshot.jobs.filter((posting) =>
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
  const checkedAt = snapshot.generatedAt;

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
      snapshot,
      activePostings.length,
      matchingPostings.length,
      page.length,
    ),
  };
}

export function getPublishedJobById(
  id: string,
  options: { now?: Date; snapshot?: PublishedJobsSnapshot } = {},
) {
  const now = options.now ?? new Date();
  const snapshot = options.snapshot ?? PUBLISHED_JOBS_SNAPSHOT;
  const posting = snapshot.jobs.find(
    (candidate) => candidate.id === id && isPublishableActive(candidate, now),
  );
  if (!posting) {
    return null;
  }
  return toPublicJob(
    posting,
    posting.source.verifiedAt ?? snapshot.generatedAt,
  );
}

export function listPublishedJobSources(
  options: { snapshot?: PublishedJobsSnapshot } = {},
) {
  const snapshot = options.snapshot ?? PUBLISHED_JOBS_SNAPSHOT;
  return {
    checkedAt: snapshot.generatedAt,
    coverage: snapshot.coverage,
    sources: snapshot.sourceRuns.map((run) => ({
      sourceId: run.sourceId,
      organization: run.organization,
      status: run.status,
      attemptedAt: run.attemptedAt,
      lastSuccessfulAt: run.lastSuccessfulAt,
      publishedPostingCount: run.published,
      reason: run.reason,
    })),
  };
}

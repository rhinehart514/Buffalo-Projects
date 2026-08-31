import { NextResponse } from "next/server";

import { isPostingActiveAtRead } from "@/jobs/activeEvidence";
import { getPublicJobs } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type {
  CompensationPeriod,
  CompensationProvenance,
  NormalizedJobPosting,
  OpportunityKind,
  Sector,
  SourceTier,
  WorkMode,
} from "@/jobs/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 120;
const MAX_CURSOR_LENGTH = 512;
const MAX_PAY = 1_000_000_000;
const CACHE_CONTROL = "public, max-age=30, s-maxage=60, must-revalidate";

const OPPORTUNITY_KINDS: readonly OpportunityKind[] = [
  "job",
  "internship",
  "apprenticeship",
  "civil_service_job",
  "civil_service_exam",
  "training",
  "contract",
  "temporary",
  "unknown",
];

const SECTORS: readonly Sector[] = [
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
];

const WORK_MODES: readonly WorkMode[] = [
  "onsite",
  "hybrid",
  "remote",
  "unknown",
];

const SOURCE_TIERS: readonly SourceTier[] = [
  "canonical-employer",
  "official-public",
  "official-program",
  "staffing-agency",
  "local-board",
  "secondary",
  "unknown",
];

type CursorKey = {
  postedAt: string | null;
  tie: string;
};

interface JobsQuery {
  search: string | null;
  opportunityKind: OpportunityKind | null;
  sector: Sector | null;
  workMode: WorkMode | null;
  sourceTier: SourceTier | null;
  minPay: number | null;
  newSince: Date | null;
  cursor: CursorKey | null;
  limit: number;
}

class InvalidJobsQueryError extends Error {}

function readAlias(
  searchParams: URLSearchParams,
  names: readonly string[],
  label: string,
): string | null {
  const values = names.flatMap((name) => searchParams.getAll(name));
  const distinctValues = [...new Set(values)];
  if (distinctValues.length > 1) {
    throw new InvalidJobsQueryError(`${label} must be supplied at most once`);
  }
  return distinctValues[0] ?? null;
}

function parseEnum<T extends string>(
  raw: string | null,
  label: string,
  allowed: readonly T[],
): T | null {
  if (raw === null) {
    return null;
  }
  const value = raw.trim();
  if (!allowed.includes(value as T)) {
    throw new InvalidJobsQueryError(
      `${label} must be one of: ${allowed.join(", ")}`,
    );
  }
  return value as T;
}

function parseLimit(raw: string | null): number {
  if (raw === null) {
    return DEFAULT_LIMIT;
  }
  if (!/^\d+$/.test(raw.trim())) {
    throw new InvalidJobsQueryError("limit must be a positive integer");
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new InvalidJobsQueryError("limit must be a positive integer");
  }
  return Math.min(value, MAX_LIMIT);
}

function parseSearch(raw: string | null): string | null {
  if (raw === null) {
    return null;
  }
  const value = raw.trim();
  if (value.length > MAX_SEARCH_LENGTH) {
    throw new InvalidJobsQueryError(
      `search must be ${MAX_SEARCH_LENGTH} characters or fewer`,
    );
  }
  return value || null;
}

function parseMinPay(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const normalized = raw.trim();
  const value = Number(normalized);
  if (!normalized || !Number.isFinite(value) || value < 0 || value > MAX_PAY) {
    throw new InvalidJobsQueryError(
      `minPay must be a number from 0 to ${MAX_PAY}`,
    );
  }
  return value;
}

function parseNewSince(raw: string | null): Date | null {
  if (raw === null) {
    return null;
  }
  const value = new Date(raw.trim());
  if (!raw.trim() || Number.isNaN(value.getTime())) {
    throw new InvalidJobsQueryError("newSince must be a valid date");
  }
  return value;
}

function parseCursor(raw: string | null): CursorKey | null {
  if (raw === null) {
    return null;
  }
  if (raw.length === 0 || raw.length > MAX_CURSOR_LENGTH) {
    throw new InvalidJobsQueryError("cursor is invalid");
  }

  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const value: unknown = JSON.parse(decoded);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("cursor payload is not an object");
    }
    const record = value as Record<string, unknown>;
    const postedAt = record["postedAt"];
    const tie = record["tie"];
    if (
      (postedAt !== null && typeof postedAt !== "string") ||
      typeof tie !== "string" ||
      tie.length === 0 ||
      tie.length > 512
    ) {
      throw new Error("cursor payload has invalid fields");
    }
    if (
      typeof postedAt === "string" &&
      Number.isNaN(new Date(postedAt).getTime())
    ) {
      throw new Error("cursor date is invalid");
    }
    return { postedAt, tie };
  } catch {
    throw new InvalidJobsQueryError("cursor is invalid");
  }
}

function parseJobsQuery(searchParams: URLSearchParams): JobsQuery {
  return {
    search: parseSearch(
      readAlias(searchParams, ["q", "query", "search"], "search"),
    ),
    opportunityKind: parseEnum(
      readAlias(
        searchParams,
        ["opportunityKind", "opportunity-kind", "kind"],
        "opportunityKind",
      ),
      "opportunityKind",
      OPPORTUNITY_KINDS,
    ),
    sector: parseEnum(
      readAlias(searchParams, ["sector"], "sector"),
      "sector",
      SECTORS,
    ),
    workMode: parseEnum(
      readAlias(searchParams, ["workMode", "work-mode"], "workMode"),
      "workMode",
      WORK_MODES,
    ),
    sourceTier: parseEnum(
      readAlias(searchParams, ["sourceTier", "source-tier"], "sourceTier"),
      "sourceTier",
      SOURCE_TIERS,
    ),
    minPay: parseMinPay(
      readAlias(
        searchParams,
        ["minPay", "min-pay", "minDisclosedPay", "min-disclosed-pay"],
        "minPay",
      ),
    ),
    newSince: parseNewSince(
      readAlias(searchParams, ["newSince", "new-since", "since"], "newSince"),
    ),
    cursor: parseCursor(readAlias(searchParams, ["cursor"], "cursor")),
    limit: parseLimit(readAlias(searchParams, ["limit"], "limit")),
  };
}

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
  if (left.tie < right.tie) {
    return -1;
  }
  if (left.tie > right.tie) {
    return 1;
  }
  return 0;
}

function encodeCursor(posting: NormalizedJobPosting): string {
  return Buffer.from(
    JSON.stringify(postingCursorKey(posting)),
    "utf8",
  ).toString("base64url");
}

function searchText(posting: NormalizedJobPosting): string {
  return [
    posting.title,
    posting.employer,
    posting.source.organization,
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
  query: JobsQuery,
): boolean {
  if (
    query.search &&
    !searchText(posting).includes(query.search.toLowerCase())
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

function toPublicJob(posting: NormalizedJobPosting, checkedAt: string) {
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
  activeCount: number,
  matchingCount: number,
  returnedCount: number,
) {
  const coverage = PUBLISHED_JOBS_SNAPSHOT.coverage;
  return {
    checkedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    dataSource: "published-snapshot" as const,
    snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    sourceCount: coverage.sourceCount,
    retainedSourceCount: coverage.retainedSourceCount,
    sourceReportedPostingCount: coverage.sourceReportedPostingCount,
    checkedPostingCount: coverage.checkedPostingCount,
    retainedPostingCount: coverage.retainedPostingCount,
    snapshotPostingCount: coverage.activePostingCount,
    // Compatibility fields from the retired Firestore supply path. Keep the
    // keys for existing clients, but do not pretend a cache was read or map a
    // retained source to the unrelated quarantine concept.
    cacheReadStatus: "not-applicable" as const,
    cacheError: null,
    cacheDocumentsRead: 0,
    healthySourceCount: coverage.healthySourceCount,
    quarantinedSourceCount: 0,
    failedSourceCount: coverage.failedSourceCount,
    staleSourceCount: 0,
    seedPostingCount: 0,
    cachedPostingCount: 0,
    activePostingCount: activeCount,
    matchingPostingCount: matchingCount,
    returnedPostingCount: returnedCount,
  };
}

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export function GET(request: Request) {
  const now = new Date();

  let query: JobsQuery;
  try {
    query = parseJobsQuery(new URL(request.url).searchParams);
  } catch (error) {
    return errorResponse(
      error instanceof InvalidJobsQueryError
        ? error.message
        : "Invalid query parameters",
    );
  }

  try {
    const activePostings = getPublicJobs(now).filter((posting) =>
      isPublishableActive(posting, now),
    );
    const matchingPostings = activePostings
      .filter((posting) => matchesQuery(posting, query))
      .sort((left, right) =>
        compareCursorKeys(postingCursorKey(left), postingCursorKey(right)),
      );
    const afterCursor = query.cursor
      ? matchingPostings.filter(
          (posting) =>
            compareCursorKeys(postingCursorKey(posting), query.cursor!) > 0,
        )
      : matchingPostings;
    const page = afterCursor.slice(0, query.limit);
    const hasMore = afterCursor.length > page.length;
    const last = page.at(-1);
    const checkedAt = PUBLISHED_JOBS_SNAPSHOT.generatedAt;
    const response = NextResponse.json({
      jobs: page.map((posting) =>
        toPublicJob(posting, posting.source.verifiedAt ?? checkedAt),
      ),
      pagination: {
        limit: query.limit,
        cursor: query.cursor ? "provided" : null,
        nextCursor: hasMore && last ? encodeCursor(last) : null,
        hasMore,
        totalMatching: matchingPostings.length,
      },
      coverage: publicCoverage(
        activePostings.length,
        matchingPostings.length,
        page.length,
      ),
    });
    response.headers.set("Cache-Control", CACHE_CONTROL);
    response.headers.set("Vary", "Accept");
    return response;
  } catch {
    return errorResponse("Jobs are temporarily unavailable", 503);
  }
}

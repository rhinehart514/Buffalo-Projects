import { jobFirstSeenAt } from "@/changes/firstSeenLedger";
import { matchesFactFilters, type SeniorityLevel } from "@/jobs/facts";
import {
  readPublicJobs,
  type PublicJobsEvidenceStatus,
} from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import {
  OPPORTUNITY_KINDS,
  SECTORS,
  SENIORITY_LEVELS,
  SOURCE_TIERS,
  WORK_MODES,
  type OpportunityKind,
  type PublishedJob,
  type Sector,
  type SourceTier,
  type WorkMode,
} from "@/jobs/schema";
import {
  compareCursorKeys,
  decodeCursor,
  encodeCursor,
  InvalidCursorError,
  isPublishableActive,
  JOB_SORTS,
  postingCursorKey,
  toPublicJob,
  type CursorKey,
  type JobSort,
} from "@/jobs/searchHelpers";
import { CACHE_CONTROL as HTTP_CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { matchesWords } from "@/lib/wordMatch";
import { publishedSourceScorecard } from "@/reports/sourceScorecardLive";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 120;
const MAX_PAY = 1_000_000_000;
const CACHE_CONTROL = "public, max-age=30, s-maxage=60, must-revalidate";

interface JobsQuery {
  search: string | null;
  opportunityKind: OpportunityKind | null;
  sector: Sector | null;
  workMode: WorkMode | null;
  sourceTier: SourceTier | null;
  minPay: number | null;
  payDisclosed: boolean;
  noDegreeRequired: boolean;
  seniority: SeniorityLevel | null;
  skill: string | null;
  occupation: string | null;
  techOnly: boolean;
  /** Only postings Buffalo Projects first published after this time. */
  newSince: Date | null;
  sort: JobSort;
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

function parseFlag(raw: string | null, label: string): boolean {
  if (raw === null) {
    return false;
  }
  const value = raw.trim().toLowerCase();
  if (value !== "true" && value !== "false" && value !== "1" && value !== "0") {
    throw new InvalidJobsQueryError(`${label} must be true or false`);
  }
  return value === "true" || value === "1";
}

function parseSkill(raw: string | null): string | null {
  if (raw === null) {
    return null;
  }
  const value = raw.trim();
  if (value.length > 40) {
    throw new InvalidJobsQueryError("skill must be 40 characters or fewer");
  }
  return value || null;
}

const OCCUPATION_PREFIX = /^\d{2}(?:-\d{1,4}(?:\.\d{2})?)?$/;

function parseOccupation(raw: string | null): string | null {
  if (raw === null) {
    return null;
  }
  const value = raw.trim();
  if (!OCCUPATION_PREFIX.test(value)) {
    throw new InvalidJobsQueryError(
      'occupation must be an O*NET-SOC or SOC code or prefix, such as "15-1252" or "29"',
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
  try {
    return decodeCursor(raw);
  } catch (error) {
    if (error instanceof InvalidCursorError) {
      throw new InvalidJobsQueryError(error.message);
    }
    throw error;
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
    payDisclosed: parseFlag(
      readAlias(
        searchParams,
        ["payDisclosed", "pay-disclosed"],
        "payDisclosed",
      ),
      "payDisclosed",
    ),
    noDegreeRequired: parseFlag(
      readAlias(
        searchParams,
        ["noDegreeRequired", "no-degree-required", "noDegree"],
        "noDegreeRequired",
      ),
      "noDegreeRequired",
    ),
    seniority: parseEnum(
      readAlias(searchParams, ["seniority"], "seniority"),
      "seniority",
      SENIORITY_LEVELS,
    ),
    skill: parseSkill(readAlias(searchParams, ["skill"], "skill")),
    occupation: parseOccupation(
      readAlias(searchParams, ["occupation", "soc"], "occupation"),
    ),
    techOnly: parseFlag(
      readAlias(searchParams, ["techOnly", "tech-only"], "techOnly"),
      "techOnly",
    ),
    newSince: parseNewSince(
      readAlias(searchParams, ["newSince", "new-since", "since"], "newSince"),
    ),
    sort:
      parseEnum(readAlias(searchParams, ["sort"], "sort"), "sort", JOB_SORTS) ??
      "newest",
    cursor: parseCursor(readAlias(searchParams, ["cursor"], "cursor")),
    limit: parseLimit(readAlias(searchParams, ["limit"], "limit")),
  };
}

function searchFields(posting: PublishedJob) {
  return [
    posting.title,
    posting.employer,
    posting.source.organization,
    posting.location.city,
    posting.location.region,
    posting.location.country,
  ];
}

function matchesQuery(
  posting: PublishedJob,
  key: CursorKey,
  query: JobsQuery,
): boolean {
  if (query.search && !matchesWords(searchFields(posting), query.search)) {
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
  if (query.sourceTier !== null && posting.sourceTier !== query.sourceTier) {
    return false;
  }
  if (
    !matchesFactFilters(posting, {
      workMode: query.workMode,
      minPay: query.minPay,
      payPeriod: null,
      payDisclosed: query.payDisclosed,
      noDegreeRequired: query.noDegreeRequired,
      seniority: query.seniority,
      skill: query.skill,
      occupation: query.occupation,
      techOnly: query.techOnly,
    })
  ) {
    return false;
  }
  if (
    query.newSince !== null &&
    Date.parse(key.firstSeenAt) <= query.newSince.getTime()
  ) {
    return false;
  }
  return true;
}

function publicCoverage(
  evidence: PublicJobsEvidenceStatus,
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
    healthySourceCount: evidence.healthySourceCount,
    quarantinedSourceCount: 0,
    failedSourceCount: coverage.failedSourceCount,
    staleSourceCount: evidence.staleSourceCount,
    evidenceStatus: evidence.status,
    expiredPostingCount: evidence.expiredPostingCount,
    seedPostingCount: 0,
    cachedPostingCount: 0,
    activePostingCount: activeCount,
    matchingPostingCount: matchingCount,
    returnedPostingCount: returnedCount,
    // Corpus-wide completeness and audit status; per source at /api/jobs/sources.
    quality: publishedSourceScorecard().corpus,
  };
}

function errorResponse(message: string, status = 400) {
  return jsonResponse(
    { error: message },
    {
      status,
      headers: { "Cache-Control": HTTP_CACHE_CONTROL.noStore },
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
    const publicJobs = readPublicJobs(now);
    const activePostings = publicJobs.jobs.filter((posting) =>
      isPublishableActive(posting, now),
    );
    const matchingPostings = activePostings
      .map((posting) => ({
        posting,
        key: postingCursorKey(
          posting,
          jobFirstSeenAt(posting, PUBLISHED_JOBS_SNAPSHOT.generatedAt),
        ),
      }))
      .filter(({ posting, key }) => matchesQuery(posting, key, query))
      .sort((left, right) =>
        compareCursorKeys(left.key, right.key, query.sort),
      );
    const afterCursor = query.cursor
      ? matchingPostings.filter(
          ({ key }) => compareCursorKeys(key, query.cursor!, query.sort) > 0,
        )
      : matchingPostings;
    const page = afterCursor.slice(0, query.limit);
    const hasMore = afterCursor.length > page.length;
    const last = page.at(-1);
    const response = jsonResponse({
      jobs: page.map(({ posting, key }) =>
        toPublicJob(posting, key.firstSeenAt),
      ),
      pagination: {
        limit: query.limit,
        cursor: query.cursor ? "provided" : null,
        nextCursor: hasMore && last ? encodeCursor(last.key) : null,
        hasMore,
        totalMatching: matchingPostings.length,
      },
      coverage: publicCoverage(
        publicJobs.evidence,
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

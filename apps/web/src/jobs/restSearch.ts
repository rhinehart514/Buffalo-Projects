import {
  searchJobs,
  JOB_SEARCH_DEFAULT_LIMIT,
  JOB_SEARCH_MAX_LIMIT,
  type JobSearchQuery,
} from "./jobSearchService";
import { currentJobsSnapshot } from "./organizationRecord";
import {
  LICENSES,
  OPPORTUNITY_KINDS,
  SECTORS,
  SENIORITY_LEVELS,
  SHIFTS,
  SOURCE_TIERS,
  WORK_MODES,
} from "./schema";
import {
  decodeCursor,
  encodeCursor,
  InvalidCursorError,
  JOB_SORTS,
  type CursorKey,
} from "./searchHelpers";

import { publishedRegionalCoverage } from "@/reports/regionalCoverageLive";
import { publishedSourceScorecard } from "@/reports/sourceScorecardLive";

const DEFAULT_LIMIT = JOB_SEARCH_DEFAULT_LIMIT;
const MAX_LIMIT = JOB_SEARCH_MAX_LIMIT;
const MAX_SEARCH_LENGTH = 120;
const MAX_PAY = 1_000_000_000;
type JobsQuery = Omit<
  JobSearchQuery,
  "cursor" | "location" | "minAnnualPay" | "compensationPeriod"
> & { cursor: CursorKey | null };

export class InvalidJobsQueryError extends Error {}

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
  const found = allowed.find((candidate) => candidate === value);
  if (found === undefined) {
    throw new InvalidJobsQueryError(
      `${label} must be one of: ${allowed.join(", ")}`,
    );
  }
  return found;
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

const MAX_EMPLOYER_LENGTH = 100;

/** The MCP `employer` filter's bounds (`searchJobsMcpInputSchema`). */
function parseEmployer(raw: string | null): string | null {
  if (raw === null) {
    return null;
  }
  const value = raw.trim();
  if (value.length > MAX_EMPLOYER_LENGTH) {
    throw new InvalidJobsQueryError(
      `employer must be ${MAX_EMPLOYER_LENGTH} characters or fewer`,
    );
  }
  return value || null;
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

const MAX_IDS = 50;

/** Posting IDs, repeated (`id=a&id=b`) or comma-separated, up to 50. */
function parseIds(searchParams: URLSearchParams): ReadonlySet<string> | null {
  const ids = ["id", "ids"]
    .flatMap((name) => searchParams.getAll(name))
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  if (ids.length === 0) {
    return null;
  }
  if (ids.length > MAX_IDS) {
    throw new InvalidJobsQueryError(`id accepts at most ${MAX_IDS} postings`);
  }
  return new Set(ids);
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

export function parseJobsQuery(searchParams: URLSearchParams): JobsQuery {
  return {
    search: parseSearch(
      readAlias(searchParams, ["q", "query", "search"], "search"),
    ),
    employer: parseEmployer(readAlias(searchParams, ["employer"], "employer")),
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
    license: parseEnum(
      readAlias(searchParams, ["license", "certification"], "license"),
      "license",
      LICENSES,
    ),
    shift: parseEnum(
      readAlias(searchParams, ["shift"], "shift"),
      "shift",
      SHIFTS,
    ),
    entryLevel: parseFlag(
      readAlias(searchParams, ["entryLevel", "entry-level"], "entryLevel"),
      "entryLevel",
    ),
    newSince: parseNewSince(
      readAlias(searchParams, ["newSince", "new-since", "since"], "newSince"),
    ),
    sort:
      parseEnum(readAlias(searchParams, ["sort"], "sort"), "sort", JOB_SORTS) ??
      "newest",
    ids: parseIds(searchParams),
    cursor: parseCursor(readAlias(searchParams, ["cursor"], "cursor")),
    limit: parseLimit(readAlias(searchParams, ["limit"], "limit")),
  };
}

export function searchRestJobs(query: JobsQuery, now: Date) {
  const result = searchJobs(
    {
      ...query,
      cursor: query.cursor ? encodeCursor(query.cursor) : null,
      location: null,
      compensationPeriod: null,
      minAnnualPay: null,
    },
    { now, transport: "rest" },
  );
  const snapshot = currentJobsSnapshot();
  return {
    ...result,
    coverage: {
      ...result.coverage,
      dataSource: "published-snapshot" as const,
      snapshotGeneratedAt: snapshot.generatedAt,
      sourceCount: snapshot.coverage.sourceCount,
      retainedSourceCount: snapshot.coverage.retainedSourceCount,
      sourceReportedPostingCount: snapshot.coverage.sourceReportedPostingCount,
      checkedPostingCount: snapshot.coverage.checkedPostingCount,
      retainedPostingCount: snapshot.coverage.retainedPostingCount,
      snapshotPostingCount: snapshot.coverage.activePostingCount,
      quality: publishedSourceScorecard().corpus,
      regional: publishedRegionalCoverage(now),
    },
  };
}

import type {
  Freshness,
  OpportunityKind,
  RawJobPosting,
  RawJobSource,
  Sector,
  SourceTier,
} from "../types";

export const DEFAULT_USER_AGENT = "BuffaloProjectsJobsCollector/1.0";
export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
export const DEFAULT_MAX_PAGES = 10;

export type CollectorFailureCode =
  | "timeout"
  | "aborted"
  | "http"
  | "response_too_large"
  | "invalid_json"
  | "invalid_response"
  | "invalid_url"
  | "unapproved_host"
  | "organization_mismatch"
  | "truncated"
  | "fetch";

export type CollectorFailureKind =
  | "listing"
  | "detail"
  | "organization"
  | "response";

export interface CollectorFailure {
  kind: CollectorFailureKind;
  code: CollectorFailureCode;
  message: string;
  httpStatus: number | null;
  url: string | null;
  externalId: string | null;
}

export interface CollectorDetailFailure extends CollectorFailure {
  kind: "detail";
}

export type CollectorStatus = "complete" | "partial" | "failed";

/** Minimal response contract so tests can inject a small fake without a DOM. */
export interface CollectorResponse {
  ok: boolean;
  status: number;
  statusText?: string;
  /** Final URL when the underlying fetch implementation exposes redirects. */
  url?: string;
  headers?: {
    get(name: string): string | null;
    getSetCookie?(): string[];
  };
  body?: unknown;
  text(): Promise<string>;
}

export type CollectorFetcher = (
  input: string,
  init?: RequestInit,
) => Promise<CollectorResponse>;

export interface CollectorFetchOptions {
  fetcher?: CollectorFetcher;
  timeoutMs?: number;
  maxResponseBytes?: number;
  userAgent?: string;
  signal?: AbortSignal;
  headers?: HeadersInit;
  /** Internal adapters derive this from immutable source/ATS configuration. */
  allowedHosts?: readonly string[];
  allowedHostRelation?: "exact" | "subdomain";
}

export interface CollectorRequestOptions extends CollectorFetchOptions {
  method?: string;
  body?: BodyInit | null;
  headers?: HeadersInit;
}

/** Structured source evidence retained alongside a collector result. */
export interface CollectorEvidence {
  sourceTotal?: number | null;
  acceptingCount?: number;
  canonicalDetailVerifiedCount?: number;
  freshnessUnknownCount?: number;
  staleAcceptingCount?: number;
  partialReasons?: string[];
  notes?: string[];
}

/** Source metadata accepted by all adapters; absent values stay absent/null. */
export interface CollectorSourceOptions {
  source?: RawJobSource;
  sourceId?: string | null;
  organization?: string | null;
  organizationAliases?: readonly string[];
  organizationMismatchAction?: "throw" | "quarantine";
  sourceUrl?: string | null;
  sourceTier?: SourceTier | null;
  sector?: Sector | null;
  geography?: string | null;
  platform?: string | null;
}

export interface CollectorResult {
  jobs: RawJobPosting[];
  status: CollectorStatus;
  partial: boolean;
  truncated: boolean;
  httpStatus: number | null;
  pagesFetched: number;
  detailFailures: CollectorDetailFailure[];
  failures: CollectorFailure[];
  evidence?: CollectorEvidence;
}

/** Array-compatible result for existing callers, with non-enumerable evidence. */
export type CollectorJobArray = RawJobPosting[] & Omit<CollectorResult, "jobs">;

export interface WorkdayCollectorConfig extends CollectorSourceOptions {
  host: string;
  tenant: string;
  board: string;
  locale?: string;
  searchText?: string;
  appliedFacets?: Record<string, unknown>;
  pageSize?: number;
  maxPages?: number;
  maxJobs?: number;
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface GreenhouseCollectorConfig extends CollectorSourceOptions {
  boardToken: string;
  apiBaseUrl?: string;
  pageSize?: number;
  maxPages?: number;
  maxJobs?: number;
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface LeverCollectorConfig extends CollectorSourceOptions {
  companySlug: string;
  apiBaseUrl?: string;
  pageSize?: number;
  maxPages?: number;
  maxJobs?: number;
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface JsonLdCollectorConfig extends CollectorSourceOptions {
  url: string;
  opportunityKind?: OpportunityKind;
  freshness?: Freshness;
}

export interface ConsiderCollectorConfig extends CollectorSourceOptions {
  /** Defaults to 50; Consider currently caps this endpoint at 50. */
  pageSize?: number;
  /** Defaults to six pages; the adapter never permits more than eight. */
  maxPages?: number;
  maxJobs?: number;
  /** Optional bounded canonical-page checks for freshness evidence. */
  verifyCanonicalDetails?: boolean;
  maxCanonicalDetails?: number;
  /** Exact public hosts permitted for canonical application/detail URLs. */
  allowedApplyHosts?: readonly string[];
  opportunityKind?: OpportunityKind;
}

export interface JsonLdExtractionOptions {
  source?: RawJobSource;
  sourceId?: string | null;
  organization?: string | null;
  organizationAliases?: readonly string[];
  organizationMismatchAction?: "throw" | "quarantine";
  sourceUrl?: string | null;
  sourceTier?: SourceTier | null;
  sector?: Sector | null;
  geography?: string | null;
  platform?: string | null;
  opportunityKind?: OpportunityKind;
  freshness?: Freshness;
  maxDepth?: number;
  maxNodes?: number;
}

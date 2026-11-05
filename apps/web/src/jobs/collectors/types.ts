import type { Freshness, OpportunityKind, Sector, SourceTier } from "../schema";
import type { RawJobPosting, RawJobSource } from "../types";

import type { HostThrottle } from "./hostThrottle";
import type { RobotsGuard } from "./robotsTypes";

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
  /** The source's robots.txt disallows the URL for our user agent. */
  | "robots_disallowed"
  /** The source's robots.txt answered 5xx/429 or not at all: rules unknown. */
  | "robots_unavailable"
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
  /** Extra attempts after a transient failure; defaults to 1. */
  retries?: number;
  retryDelayMs?: number;
  /** Per-host limits; defaults to the process-wide shared throttle. */
  throttle?: HostThrottle;
  /** Counts HTTP 429 back-offs taken on this source's behalf. */
  rateLimit?: RateLimitWaits;
  /**
   * Decides each URL against the host's robots.txt before it is fetched;
   * defaults to the process-wide guard (see robots.ts).
   */
  robots?: RobotsGuard;
}

export interface RateLimitWaits {
  waits: number;
  waitMs: number;
}

export interface CollectorRequestOptions extends CollectorFetchOptions {
  method?: string;
  body?: BodyInit | null;
  headers?: HeadersInit;
  /**
   * `"manual"` hands a 3xx back to the adapter with its headers instead of
   * following it, for boards that set session cookies on a redirect.
   */
  redirect?: RequestRedirect;
}

/** Structured source evidence retained alongside a collector result. */
export interface CollectorEvidence {
  sourceTotal?: number | null;
  acceptingCount?: number;
  /** Listings the source reported but the host policy deliberately excluded. */
  policyRejectedCount?: number;
  /** Listings skipped before detail fetch because they were out of scope. */
  outOfScopeCount?: number;
  /** HTTP 429 back-offs taken while reading, and their total wait. */
  rateLimitWaits?: number;
  rateLimitWaitMs?: number;
  canonicalDetailVerifiedCount?: number;
  freshnessUnknownCount?: number;
  staleAcceptingCount?: number;
  /** Listings left out because the source's own timestamp is too old. */
  staleRejectedCount?: number;
  /** Listings left out because a failed detail check met an aging posting. */
  unverifiedStaleCount?: number;
  /** Listings left out as reposts of a newer copy (same employer, title, place). */
  repostDuplicateCount?: number;
  partialReasons?: string[];
  notes?: string[];
}

/** Source metadata accepted by all adapters; absent values stay absent/null. */
export interface CollectorSourceOptions {
  opportunityKind?: OpportunityKind;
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
  /**
   * Listed jobs whose own detail page answered 404 or 410: the posting was
   * taken down, so the job is left out without doubting the rest of the scan.
   */
  goneDetails: CollectorDetailFailure[];
  failures: CollectorFailure[];
  evidence?: CollectorEvidence;
}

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
  /** Listing rows whose `locationsText` fails this check are skipped. */
  listingInScope?: (locationsText: string | null) => boolean;
  /**
   * Tenants that name locations after their own buildings ("Hospital",
   * "Carlton House"): the address each such name stands for.
   */
  siteLocations?: Readonly<Partial<Record<string, string>>>;
  opportunityKind?: OpportunityKind;
}

export interface GreenhouseCollectorConfig extends CollectorSourceOptions {
  boardToken: string;
  apiBaseUrl?: string;
  /** The board API returns every job in one response; this bounds the read. */
  maxJobs?: number;
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface LeverCollectorConfig extends CollectorSourceOptions {
  companySlug: string;
  /** Exact source location labels, ORed by the documented public API. */
  locationFilters?: readonly string[];
  apiBaseUrl?: string;
  pageSize?: number;
  maxPages?: number;
  maxJobs?: number;
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface SuccessFactorsRssCollectorConfig extends CollectorSourceOptions {
  /**
   * Career-site root, including a brand path when the site hosts several
   * brands (e.g. `https://careers.northeastgrocery.com/Tops`). The brand
   * path's `/search/` pages list only that brand's jobs.
   */
  siteUrl: string;
  locale?: string;
  /** Bounds the listing; search pages hold 25 rows each. */
  maxJobs?: number;
  /**
   * Listing rows whose stated location fails this check are skipped before
   * their posting page is read. Rows without a state are always read.
   */
  listingInScope?: (locationsText: string | null) => boolean;
  opportunityKind?: OpportunityKind;
}

export interface PeopleAdminAtomCollectorConfig extends CollectorSourceOptions {
  /** Applicant-portal origin, e.g. `https://www.ubjobs.buffalo.edu`. */
  siteUrl: string;
  /** Where every posting on this portal is; entries and pages carry no location. */
  location?: string;
  /** Read each posting page for its employment type and deadline. */
  includeDetails?: boolean;
  /** Bounds Atom `rel="next"` pages; current portals return one page. */
  maxPages?: number;
  maxJobs?: number;
  opportunityKind?: OpportunityKind;
}

export interface WordPressRestCollectorConfig extends CollectorSourceOptions {
  /** REST root, e.g. `https://westherrjobs.com/wp-json/wp/v2`. */
  apiBaseUrl: string;
  postType: string;
  /** Taxonomy whose embedded term names are the posting's locations. */
  locationTaxonomy?: string;
  /** Taxonomy whose embedded term names describe the employment type. */
  employmentTaxonomy?: string;
  pageSize?: number;
  maxPages?: number;
  maxJobs?: number;
  opportunityKind?: OpportunityKind;
  /** Read the rendered page of a record whose REST content is empty. */
  includeDetails?: boolean;
}

export interface UkgRecruitingCollectorConfig extends CollectorSourceOptions {
  /**
   * Public job board root, e.g.
   * `https://recruiting.ultipro.com/PEO1000PEOP/JobBoard/7d743a67-…`.
   */
  boardUrl: string;
  /** Requested as the search `Top`; UKG boards serve at most 50 per page. */
  pageSize?: number;
  maxJobs?: number;
  /** Fetch each opportunity page for its full description. */
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface IcimsPortalCollectorConfig extends CollectorSourceOptions {
  /** Classic iCIMS portal origin, e.g. `https://canisiusuniversity-puzzlehr.icims.com`. */
  portalUrl: string;
  maxJobs?: number;
  opportunityKind?: OpportunityKind;
}

export interface IcimsCareerSiteCollectorConfig extends CollectorSourceOptions {
  /** iCIMS career-site (Attract) origin, e.g. `https://careers.ctg.com`. */
  siteUrl: string;
  /** Search filters sent with every `/api/jobs` page, e.g. `{ state: "New York" }`. */
  query?: Readonly<Record<string, string>>;
  /** Requested as the search `limit`; career sites serve at most 100. */
  pageSize?: number;
  maxJobs?: number;
  opportunityKind?: OpportunityKind;
}

export interface FindlyCollectorConfig extends CollectorSourceOptions {
  /** Symphony Talent (Findly) Google-Jobs search endpoint. */
  apiUrl: string;
  /** Google Talent company, e.g. `companies/e4ff9e54-…`. */
  companyName: string;
  query?: string;
  /** ATS portals the employer's public career site shows; others are internal. */
  atsPortalIds: readonly string[];
  /** Keep only rows whose `primary_state` is one of these. */
  regions?: readonly string[];
  pageSize?: number;
  maxPages?: number;
  opportunityKind?: OpportunityKind;
}

export interface InforLandmarkCollectorConfig extends CollectorSourceOptions {
  /** The board's Jobs web app root, e.g. `https://css-….inforcloudsuite.com/hcm/Jobs`. */
  appUrl: string;
  /** Landmark HROrganization context key, e.g. `1000` or `CHS`. */
  hrOrganization: string;
  /**
   * External boards to read, canonical first: a requisition posted to
   * several keeps the first board's page.
   */
  jobBoards: readonly string[];
  /** Rows per list page; boards answer up to a few hundred. */
  pageSize?: number;
  maxJobs?: number;
  /** Read each posting form for its description and posted salary. */
  includeDetails?: boolean;
  opportunityKind?: OpportunityKind;
}

export interface PaylocityCollectorConfig extends CollectorSourceOptions {
  /**
   * Public board page, e.g.
   * `https://recruiting.paylocity.com/recruiting/jobs/All/{companyGuid}/{name}`.
   */
  boardUrl: string;
  maxJobs?: number;
  /** Read each posting page for its full description and posted pay. */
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
  /** The time listing ages are measured from; defaults to now. */
  now?: Date;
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

export interface StateJobsNyCollectorConfig extends CollectorSourceOptions {
  /** StateJobsNY region checkboxes, e.g. `["5"]` for Western New York. */
  regions: readonly string[];
  /** Vacancies outside these counties are skipped before any detail read. */
  counties: readonly string[];
  maxJobs?: number;
  opportunityKind?: OpportunityKind;
}

export interface RecruitFrontCollectorConfig extends CollectorSourceOptions {
  /**
   * Any RecruitFront tenant origin, e.g. `https://ktufsd.recruitfront.com`.
   * Every tenant's `/JobBoard` lists the openings of all RecruitFront
   * districts in New York.
   */
  boardUrl: string;
  /** Tenant subdomains (districts and BOCES) whose openings are kept. */
  tenants: readonly string[];
  maxJobs?: number;
  opportunityKind?: OpportunityKind;
}

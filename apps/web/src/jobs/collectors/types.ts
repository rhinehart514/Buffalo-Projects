import type { Freshness, OpportunityKind, Sector, SourceTier } from "../schema";
import type { RawJobPosting, RawJobSource } from "../types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";

export const DEFAULT_MAX_PAGES = 10;

export interface CollectorDetailFailure extends CollectorFailure {
  kind: "detail";
}

type CollectorStatus = "complete" | "partial" | "failed";

/** Structured source evidence retained alongside a collector result. */
export interface CollectorEvidence {
  sourceTotal?: number | null;
  acceptingCount?: number;
  /** Listings the source reported but the host policy deliberately excluded. */
  policyRejectedCount?: number;
  /**
   * Local listings whose own page gave no posting we could use: it carries
   * none, or its posting names another company.
   */
  noPostingCount?: number;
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
  /** Rows the board returned again for a posting already read. */
  repeatedRowCount?: number;
  partialReasons?: string[];
  notes?: string[];
}

export interface ListedPage {
  url: string;
  /** The date the listing gives the page, as written; null when it gives none. */
  lastmod: string | null;
}

export interface KnownOutsidePages {
  /** The listed pages that need no read this run. */
  skip(listed: readonly ListedPage[]): ReadonlySet<string>;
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
  /** Listings whose stated location fails this are skipped before their detail read. */
  listingInScope?: (locationsText: string | null) => boolean;
  /** Listed pages an earlier run read as outside WNY, for listings that name no place. */
  outsidePostings?: KnownOutsidePages;
}

export interface CollectorResult {
  jobs: RawJobPosting[];
  /**
   * Postings the source still lists that an earlier run read as outside WNY.
   * They were not read again, and count as observed like the ones in `jobs`.
   */
  knownOutsideCount?: number;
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
  /**
   * For a board that says how many listings it holds: whether each one was
   * collected or left out on purpose. Decides the scan in place of `status`.
   */
  accounted?: { complete: boolean; reason: string | null };
  /** Each posting returned was read, but an omission cannot prove closure. */
  verifiedSitemap?: boolean;
  /**
   * External ids of postings the source still lists whose own hiring-system
   * page answered 404 or 410.
   */
  goneLinks?: readonly string[];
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

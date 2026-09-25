import type {
  CompensationPeriod,
  CompensationProvenance,
  EmploymentType,
  Freshness,
  ImageProvenance,
  ImageReference,
  ImageReviewState,
  JobSource,
  OpportunityKind,
  Sector,
  SourceTier,
  WorkMode,
} from "./schema";

/**
 * Untrusted collector input. `normalizeJobPosting` turns these into records
 * that satisfy `JobPostingSchema` in ./schema.
 */

export type RawCompensationPeriod =
  | CompensationPeriod
  | "hourly"
  | "daily"
  | "weekly"
  | "monthly"
  | "annual"
  | "annually"
  | "per_hour"
  | "per_day"
  | "per_week"
  | "per_month"
  | "per_year";

export interface RawLocation {
  raw?: string | null;
  display?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  workMode?: WorkMode | null;
  /** Accepted for source compatibility but intentionally ignored by normalization. */
  latitude?: number | null;
  longitude?: number | null;
}

export interface RawCompensation {
  original?: string | null;
  min?: number | null;
  max?: number | null;
  amount?: number | null;
  period?: RawCompensationPeriod | null;
  currency?: string | null;
  provenance?: CompensationProvenance | null;
}

export type RawCompensationInput = string | RawCompensation | null | undefined;

/** Source metadata as a collector may receive it before defaults are applied. */
export interface RawJobSource {
  sourceId?: string | null;
  id?: string | null;
  organization?: string | null;
  name?: string | null;
  sourceUrl?: string | null;
  url?: string | null;
  sourceTier?: SourceTier | null;
  sector?: Sector | null;
  geography?: string | null;
  platform?: string | null;
  image?: ImageReference | string | null;
  verifiedAt?: string | null;
  sourceType?: string | null;
  careersUrl?: string | null;
}

export interface RawJobPosting {
  source?: JobSource | RawJobSource | string | null;
  sourceId?: string | null;
  externalId?: string | null;
  id?: string | null;
  title?: string | null;
  employer?: string | null;
  organization?: string | null;
  url?: string | null;
  applicationUrl?: string | null;
  description?: string | null;
  location?: string | RawLocation | null;
  pay?: RawCompensationInput;
  compensation?: RawCompensationInput;
  opportunityKind?: OpportunityKind | null;
  kind?: OpportunityKind | null;
  sector?: Sector | null;
  sourceTier?: SourceTier | null;
  workMode?: WorkMode | null;
  employmentType?: EmploymentType | null;
  freshness?: Freshness | null;
  postedAt?: string | null;
  deadline?: string | null;
  image?: ImageReference | string | null;
  imageUrl?: string | null;
  imageSourceUrl?: string | null;
  imageProvenance?: ImageProvenance | null;
  imageReviewState?: ImageReviewState | null;
}

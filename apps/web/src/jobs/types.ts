/**
 * The deliberately small vocabulary used by the public WNY jobs index.
 * `unknown` is a real value: collectors should not infer a value they did not
 * observe at the source.
 */
export type OpportunityKind =
  | "job"
  | "internship"
  | "apprenticeship"
  | "civil_service_job"
  | "civil_service_exam"
  | "training"
  | "contract"
  | "temporary"
  | "unknown";

export type Sector =
  | "education"
  | "healthcare"
  | "public_service"
  | "arts_culture"
  | "nonprofit_community"
  | "finance_insurance"
  | "professional_services"
  | "technology"
  | "manufacturing"
  | "construction_trades"
  | "energy_utilities"
  | "logistics_transportation"
  | "retail_hospitality_food"
  | "media"
  | "training_apprenticeship"
  | "multi_sector_board"
  | "unknown";

export type SourceTier =
  | "canonical-employer"
  | "official-public"
  | "official-program"
  | "staffing-agency"
  | "local-board"
  | "secondary"
  | "unknown";

export type WorkMode = "onsite" | "hybrid" | "remote" | "unknown";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "temporary"
  | "seasonal"
  | "contract"
  | "internship"
  | "fellowship"
  | "per_diem"
  | "civil_service"
  | "unknown";

export type Freshness = "current" | "stale" | "expired" | "unknown";

export type ImageProvenance =
  | "employer"
  | "official_careers_page"
  | "official_ats"
  | "source_page"
  | "third_party"
  | "unknown";

export type ImageReviewState =
  | "unreviewed"
  | "reviewed"
  | "rejected"
  | "unknown";

export type CompensationProvenance = "disclosed" | "estimated" | "unknown";

export type CompensationPeriod =
  | "hour"
  | "day"
  | "week"
  | "month"
  | "year"
  | "semester"
  | "unknown";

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

export type AnnualizationState = "disclosed" | "estimated" | "not_available";

export interface ImageReference {
  url: string | null;
  sourceUrl: string | null;
  provenance: ImageProvenance;
  reviewState: ImageReviewState;
}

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

export interface NormalizedLocation {
  /** The source value, retained for auditability. */
  original: string | null;
  display: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  country: string | null;
  workMode: WorkMode;
  /** Coordinates are intentionally never geocoded during normalization. */
  latitude: null;
  longitude: null;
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

export interface Compensation {
  /** Trimmed source text or a supplied source description. */
  original: string | null;
  currency: string | null;
  min: number | null;
  max: number | null;
  period: CompensationPeriod;
  provenance: CompensationProvenance;
  annualMin: number | null;
  annualMax: number | null;
  /** Conversion is marked estimated when a standard work-year factor is used. */
  annualization: AnnualizationState;
}

export interface JobSource {
  sourceId: string;
  id?: string;
  organization: string | null;
  sourceUrl: string | null;
  url?: string | null;
  sourceTier: SourceTier;
  sector: Sector;
  geography: string | null;
  platform: string | null;
  image: ImageReference;
  verifiedAt: string | null;
  /** Optional human-facing aliases retained when a source supplies them. */
  name?: string | null;
  sourceType?: string | null;
  careersUrl?: string | null;
}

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

export interface JobPosting {
  id: string | null;
  sourceId: string;
  source: JobSource;
  externalId: string | null;
  title: string | null;
  employer: string | null;
  canonicalTitle: string | null;
  canonicalEmployer: string | null;
  titleFingerprint: string | null;
  employerFingerprint: string | null;
  titleEmployerFingerprint: string | null;
  duplicateClusteringKey: string;
  url: string | null;
  applicationUrl: string | null;
  description: string | null;
  location: NormalizedLocation;
  compensation: Compensation | null;
  opportunityKind: OpportunityKind;
  sector: Sector;
  sourceTier: SourceTier;
  workMode: WorkMode;
  employmentType: EmploymentType;
  freshness: Freshness;
  postedAt: string | null;
  deadline: string | null;
  image: ImageReference;
  imageUrl: string | null;
  imageSourceUrl: string | null;
  imageProvenance: ImageProvenance;
  imageReviewState: ImageReviewState;
}

export type NormalizedJobPosting = JobPosting;

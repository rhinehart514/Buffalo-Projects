import { BUFFALO_JOBS, type BuffaloJobSeed } from "@/data/buffalo-jobs";
import {
  JOB_SOURCE_IMAGES,
  type JobSourceImageManifestEntry,
} from "@/data/job-source-images";
import {
  JOB_SOURCES,
  type JobSource as SeedJobSource,
} from "@/data/job-sources";
import { isPostingActiveAtRead as activeEvidenceGate } from "@/jobs/activeEvidence";
import {
  normalizeJobPosting,
  normalizeJobSource,
  trimOrNull,
} from "@/jobs/normalize";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type {
  JobSource,
  ImageReference,
  NormalizedJobPosting,
  RawJobPosting,
  RawJobSource,
  Sector,
  SourceTier,
} from "@/jobs/types";
import { normalizeSafeUrl } from "@/jobs/urlSafety";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/** Firestore is deliberately isolated from the existing work queue. */
export const JOB_POSTING_CACHE_COLLECTION = "jobPostingCache";

/** A single source document is bounded before it reaches Firestore. */
export const MAX_CACHED_POSTINGS_PER_SOURCE = 100;
export const MAX_CACHED_DESCRIPTION_LENGTH = 4_000;
export const MAX_CACHED_TITLE_LENGTH = 512;
export const MAX_CACHED_EMPLOYER_LENGTH = 512;
export const MAX_CACHED_URL_LENGTH = 2_048;
export const MAX_CACHED_LOCATION_LENGTH = 1_000;
export const MAX_CACHED_COMPENSATION_LENGTH = 1_000;
export const MAX_CACHED_DUPLICATE_KEY_LENGTH = 4_096;
/** Keep headroom below Firestore's 1 MiB document limit. */
export const MAX_CACHE_DOCUMENT_BYTES = 900_000;
export const DEFAULT_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1_000;

export type JobPostingCacheStatus =
  | "healthy"
  | "quarantined"
  | "failed"
  | "empty";

/** Evidence recorded by a collector alongside the normalized source scan. */
export interface JobSourceScanMetadata {
  deterministicNormalization?: boolean;
  activeEvidence?: boolean;
  collector?: string | null;
  method?: string | null;
  endpoint?: string | null;
  responseFormat?: string | null;
  httpStatus?: number | null;
  pagesFetched?: number | null;
  listingsObserved?: number | null;
  activeListingCount?: number | null;
  stableIdField?: string | null;
  detailUrlField?: string | null;
  checkedAt?: string | null;
  notes?: string | null;
}

/** One bounded Firestore document per source. */
export interface JobPostingCacheDocument {
  sourceId: string;
  source: JobSource;
  postings: readonly NormalizedJobPosting[];
  fetchedAt: string;
  status: JobPostingCacheStatus;
  errorSummary: string | null;
  scan: JobSourceScanMetadata;
}

/** Injectable for tests and for a future collector worker. */
export interface JobPostingCacheAdapter {
  readAll(): Promise<readonly JobPostingCacheDocument[]>;
  writeSource(document: JobPostingCacheDocument): Promise<void>;
}

export interface WriteJobPostingCacheInput {
  sourceId?: string | null;
  source?: JobSource | RawJobSource | string | null;
  postings: readonly RawJobPosting[];
  fetchedAt?: Date | string | null;
  status?: JobPostingCacheStatus;
  errorSummary?: string | null;
  scan?: JobSourceScanMetadata;
}

export interface ReadJobSupplyOptions {
  now?: Date | string;
  maxCacheAgeMs?: number;
  cacheAdapter?: JobPostingCacheAdapter;
}

export interface JobSupplyReadMetadata {
  readAt: string;
  cacheReadStatus: "healthy" | "empty" | "failed";
  cacheError: string | null;
  cacheDocumentsRead: number;
  healthySourceCount: number;
  quarantinedSourceCount: number;
  failedSourceCount: number;
  staleSourceCount: number;
  seedPostingCount: number;
  cachedPostingCount: number;
}

export interface JobSupplyResult {
  postings: NormalizedJobPosting[];
  metadata: JobSupplyReadMetadata;
}

const SOURCE_TIER_WEIGHT: Record<SourceTier, number> = {
  "canonical-employer": 7,
  "official-public": 6,
  "official-program": 5,
  "staffing-agency": 4,
  "local-board": 3,
  secondary: 2,
  unknown: 1,
};

const SECTOR_MAP: Record<string, Sector> = {
  education: "education",
  healthcare: "healthcare",
  "public-service": "public_service",
  "arts-culture": "arts_culture",
  "nonprofit-community": "nonprofit_community",
  "finance-insurance": "finance_insurance",
  "professional-services": "professional_services",
  technology: "technology",
  manufacturing: "manufacturing",
  "construction-trades": "construction_trades",
  "energy-utilities": "energy_utilities",
  "logistics-transportation": "logistics_transportation",
  "retail-hospitality-food": "retail_hospitality_food",
  media: "media",
  "training-apprenticeship": "training_apprenticeship",
  "multi-sector-board": "multi_sector_board",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown): string | null {
  return trimOrNull(value);
}

function sourceIdFromValue(value: unknown): string | null {
  if (typeof value === "string") {
    return readString(value);
  }
  if (isRecord(value)) {
    return readString(value["sourceId"]) ?? readString(value["id"]);
  }
  return null;
}

function readNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readNullableBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function normalizeTimestamp(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }

  if (isRecord(value)) {
    const toDate = value["toDate"];
    if (typeof toDate === "function") {
      try {
        const dateLike = value as { toDate: () => unknown };
        return normalizeTimestamp(dateLike.toDate());
      } catch (_error) {
        return null;
      }
    }
    const seconds = value["seconds"];
    if (typeof seconds === "number" && Number.isFinite(seconds)) {
      return normalizeTimestamp(new Date(seconds * 1_000));
    }
  }

  return null;
}

function normalizeScanMetadata(value: unknown): JobSourceScanMetadata {
  const record = isRecord(value) ? value : {};
  return {
    deterministicNormalization: readNullableBoolean(
      record["deterministicNormalization"],
    ),
    activeEvidence: readNullableBoolean(record["activeEvidence"]),
    collector: boundedText(record["collector"], 128),
    method: boundedText(record["method"], 32),
    endpoint: safeStoredUrl(record["endpoint"]),
    responseFormat: boundedText(record["responseFormat"], 128),
    httpStatus: readNullableNumber(record["httpStatus"]),
    pagesFetched: readNullableNumber(record["pagesFetched"]),
    listingsObserved: readNullableNumber(record["listingsObserved"]),
    activeListingCount: readNullableNumber(record["activeListingCount"]),
    stableIdField: boundedText(record["stableIdField"], 256),
    detailUrlField: boundedText(record["detailUrlField"], 256),
    checkedAt: normalizeTimestamp(record["checkedAt"]),
    notes: boundedText(record["notes"], 1_000),
  };
}

function boundedErrorSummary(value: string | null | undefined): string | null {
  const summary = trimOrNull(value);
  return summary ? summary.slice(0, 1_000) : null;
}

function boundedText(value: unknown, maxLength: number): string | null {
  const text = trimOrNull(value);
  return text ? text.slice(0, maxLength) : null;
}

/**
 * Stored links are user-visible and may be followed by other server code.
 * The shared URL policy rejects unsafe schemes, credentials, private/reserved
 * hosts, and relative links without a trusted base.
 */
function safeStoredUrl(value: unknown): string | null {
  const raw = trimOrNull(value);
  if (!raw || raw.length > MAX_CACHED_URL_LENGTH) {
    return null;
  }
  const normalized = normalizeSafeUrl(raw);
  return normalized && normalized.length <= MAX_CACHED_URL_LENGTH
    ? normalized
    : null;
}

function safeCacheDocumentId(sourceId: string): string {
  return (
    sourceId
      .normalize("NFKC")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120) || "unknown-source"
  );
}

function mapSeedSector(source: SeedJobSource): Sector {
  const explicit = source.sectors?.[0];
  if (explicit && SECTOR_MAP[explicit]) {
    return SECTOR_MAP[explicit];
  }

  const category = source.category.find((entry) => {
    const key = entry.toLowerCase();
    return key in SECTOR_MAP;
  });
  return category
    ? (SECTOR_MAP[category.toLowerCase()] ?? "unknown")
    : "unknown";
}

function normalizedUrl(value: unknown): string | null {
  const raw = safeStoredUrl(value);
  if (!raw) {
    return null;
  }

  try {
    const url = new URL(raw);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/{2,}/g, "/");
    if (url.pathname !== "/") {
      url.pathname = url.pathname.replace(/\/$/, "");
    }
    return url.toString();
  } catch (_error) {
    return null;
  }
}

/** Canonical URL used only for identity/deduplication, never for display. */
export function canonicalApplicationUrl(
  posting: Pick<NormalizedJobPosting, "applicationUrl" | "url">,
): string | null {
  return normalizedUrl(posting.applicationUrl ?? posting.url);
}

type ReviewedSeedImage = NonNullable<BuffaloJobSeed["image"]>;

function externalIdFromSeed(seed: BuffaloJobSeed): string {
  return seed.externalId;
}

const auditedSeedImagesBySourceId = new Map<string, ReviewedSeedImage>();
for (const seed of BUFFALO_JOBS) {
  if (
    seed.image?.reviewState === "reviewed" &&
    !auditedSeedImagesBySourceId.has(seed.sourceId)
  ) {
    auditedSeedImagesBySourceId.set(seed.sourceId, seed.image);
  }
}

const imageManifestBySourceId = new Map<string, JobSourceImageManifestEntry>(
  JOB_SOURCE_IMAGES.map((entry) => [entry.sourceId, entry]),
);
const approvedLocalImagePaths = new Set<string>(
  JOB_SOURCE_IMAGES.map((entry) => entry.localPath),
);
const LOCAL_IMAGE_PATH_PATTERN =
  /^\/jobs\/sources\/[a-f0-9]{64}\.(?:png|jpg|webp|gif|ico)$/;

function localImagePath(value: unknown): string | null {
  const path = trimOrNull(value);
  return path &&
    LOCAL_IMAGE_PATH_PATTERN.test(path) &&
    approvedLocalImagePaths.has(path)
    ? path
    : null;
}

function manifestImageProvenance(
  manifest: JobSourceImageManifestEntry,
  seed: SeedJobSource,
): ImageReference["provenance"] {
  if (
    normalizedUrl(manifest.imageSourceUrl) === normalizedUrl(seed.sourceUrl)
  ) {
    return "official_careers_page";
  }

  const relationship = manifest.directPublisherRelationship;
  if (
    /\b(?:ats|board|lever|workday|icims|recruitfront|applicantstack|paycom|paylocity|prismhr|talentbrew|successfactors|phenom)\b/i.test(
      relationship,
    )
  ) {
    return "official_ats";
  }
  if (/\b(?:career|employment|job|hiring)\b/i.test(manifest.imageSourceUrl)) {
    return "official_careers_page";
  }
  return "employer";
}

function sourceImage(seed: SeedJobSource): JobSource["image"] {
  const manifest = imageManifestBySourceId.get(seed.id);
  const url = localImagePath(manifest?.localPath);
  if (!manifest || !url) {
    return {
      url: null,
      sourceUrl: null,
      provenance: "unknown",
      reviewState: "unknown",
    };
  }

  const audited = auditedSeedImagesBySourceId.get(seed.id);
  const sourceUrl = safeStoredUrl(
    audited?.sourceUrl ?? manifest.imageSourceUrl,
  );
  const reviewState = audited?.reviewState ?? "reviewed";
  if (!sourceUrl || reviewState !== "reviewed") {
    return {
      url: null,
      sourceUrl: null,
      provenance: "unknown",
      reviewState: "unknown",
    };
  }

  return {
    url,
    sourceUrl,
    provenance: audited?.provenance ?? manifestImageProvenance(manifest, seed),
    reviewState: "reviewed",
  };
}

const registrySourcesById = new Map(
  JOB_SOURCES.map((seed) => [seed.id, seed] as const),
);

function registrySource(sourceId: string): JobSource | null {
  const registryId = sourceId.startsWith("43north-portfolio-")
    ? "43north-jobs-43north-org-jobs"
    : sourceId;
  const seed = registrySourcesById.get(registryId);
  if (!seed) {
    return null;
  }

  return normalizeJobSource({
    sourceId,
    id: sourceId,
    organization: boundedText(seed.organization, MAX_CACHED_EMPLOYER_LENGTH),
    sourceUrl: safeStoredUrl(seed.sourceUrl),
    sourceTier: seed.sourceTier,
    sector: mapSeedSector(seed),
    geography: boundedText(
      seed.geography.join(" | "),
      MAX_CACHED_LOCATION_LENGTH,
    ),
    platform: boundedText(seed.platform, 256),
    image: sourceImage(seed),
    verifiedAt: seed.verifiedAt,
    sourceType: boundedText(seed.sourceType, 256),
    careersUrl: safeStoredUrl(seed.sourceUrl),
  });
}

type ValidatedSeedPosting = NormalizedJobPosting &
  Pick<
    BuffaloJobSeed,
    "activeAtSource" | "checkedAt" | "validationEvidence" | "sourceProvenance"
  >;

/** Convert only the generated, active-validated corpus to core jobs. */
export function buildSeedJobPostings(): NormalizedJobPosting[] {
  return BUFFALO_JOBS.filter((seed) => seed.activeAtSource === true).map(
    (seed) => {
      const source = registrySource(seed.sourceId);
      if (!source) {
        throw new Error(`Unknown validated seed source: ${seed.sourceId}`);
      }
      const posting = normalizeJobPosting({
        ...seed,
        source,
        sourceId: seed.sourceId,
        sector: source.sector,
        sourceTier: source.sourceTier,
        externalId: externalIdFromSeed(seed),
        image: source.image,
        applicationUrl: seed.applicationUrl,
        url: seed.url,
        freshness: "current",
      });
      return Object.assign(posting, {
        activeAtSource: seed.activeAtSource,
        checkedAt: seed.checkedAt,
        validationEvidence: seed.validationEvidence,
        sourceProvenance: seed.sourceProvenance,
      }) as ValidatedSeedPosting;
    },
  );
}

function unknownImage(): ImageReference {
  return {
    url: null,
    sourceUrl: null,
    provenance: "unknown",
    reviewState: "unknown",
  };
}

function approvedImageUrl(value: unknown): string | null {
  return localImagePath(value) ?? safeStoredUrl(value);
}

function approvedImage(image: unknown): ImageReference {
  if (!isRecord(image) || image["reviewState"] !== "reviewed") {
    return unknownImage();
  }
  const url = approvedImageUrl(image["url"]);
  const sourceUrl = safeStoredUrl(image["sourceUrl"]);
  const provenance = readString(image["provenance"]);
  if (
    !url ||
    !sourceUrl ||
    !provenance ||
    ![
      "employer",
      "official_careers_page",
      "official_ats",
      "source_page",
    ].includes(provenance)
  ) {
    return unknownImage();
  }
  return {
    url,
    sourceUrl,
    provenance: provenance as ImageReference["provenance"],
    reviewState: "reviewed",
  };
}

function boundedSource(source: JobSource): JobSource {
  return normalizeJobSource(
    {
      sourceId: source.sourceId,
      id: source.sourceId,
      organization: boundedText(
        source.organization,
        MAX_CACHED_EMPLOYER_LENGTH,
      ),
      sourceUrl: safeStoredUrl(source.sourceUrl),
      sourceTier: source.sourceTier,
      sector: source.sector,
      geography: boundedText(source.geography, MAX_CACHED_LOCATION_LENGTH),
      platform: boundedText(source.platform, 256),
      image: approvedImage(source.image),
      verifiedAt: boundedText(source.verifiedAt, 64),
      sourceType: boundedText(source.sourceType, 256),
      careersUrl: safeStoredUrl(source.careersUrl),
    },
    source.sourceId,
  );
}

function boundedLocation(
  value: NormalizedJobPosting["location"],
): NormalizedJobPosting["location"] {
  return {
    ...value,
    original: boundedText(value.original, MAX_CACHED_LOCATION_LENGTH),
    display: boundedText(value.display, MAX_CACHED_LOCATION_LENGTH),
    address: boundedText(value.address, MAX_CACHED_LOCATION_LENGTH),
    city: boundedText(value.city, 256),
    region: boundedText(value.region, 128),
    postalCode: boundedText(value.postalCode, 64),
    country: boundedText(value.country, 128),
  };
}

function boundedCompensation(
  value: NormalizedJobPosting["compensation"],
): NormalizedJobPosting["compensation"] {
  if (!value) {
    return null;
  }
  return {
    ...value,
    original: boundedText(value.original, MAX_CACHED_COMPENSATION_LENGTH),
    currency: boundedText(value.currency, 32),
  };
}

function boundPosting(posting: NormalizedJobPosting): NormalizedJobPosting {
  const source = boundedSource(
    registrySource(posting.sourceId) ?? posting.source,
  );
  const postingImage = approvedImage(posting.image);
  const sourceLocalImage = localImagePath(source.image.url)
    ? source.image
    : null;
  const image =
    sourceLocalImage ?? (postingImage.url ? postingImage : source.image);
  return {
    ...posting,
    id: boundedText(posting.id, 256),
    sourceId: source.sourceId,
    source,
    sector: source.sector,
    sourceTier: source.sourceTier,
    externalId: boundedText(posting.externalId, 256),
    title: boundedText(posting.title, MAX_CACHED_TITLE_LENGTH),
    employer: boundedText(posting.employer, MAX_CACHED_EMPLOYER_LENGTH),
    canonicalTitle: boundedText(
      posting.canonicalTitle,
      MAX_CACHED_TITLE_LENGTH,
    ),
    canonicalEmployer: boundedText(
      posting.canonicalEmployer,
      MAX_CACHED_EMPLOYER_LENGTH,
    ),
    titleFingerprint: boundedText(
      posting.titleFingerprint,
      MAX_CACHED_TITLE_LENGTH,
    ),
    employerFingerprint: boundedText(
      posting.employerFingerprint,
      MAX_CACHED_EMPLOYER_LENGTH,
    ),
    titleEmployerFingerprint: boundedText(
      posting.titleEmployerFingerprint,
      MAX_CACHED_EMPLOYER_LENGTH * 2,
    ),
    duplicateClusteringKey:
      boundedText(
        posting.duplicateClusteringKey,
        MAX_CACHED_DUPLICATE_KEY_LENGTH,
      ) ?? "unknown|unknown|unknown",
    url: safeStoredUrl(posting.url),
    applicationUrl: safeStoredUrl(posting.applicationUrl),
    description: boundedText(
      posting.description,
      MAX_CACHED_DESCRIPTION_LENGTH,
    ),
    location: boundedLocation(posting.location),
    compensation: boundedCompensation(posting.compensation),
    postedAt: boundedText(posting.postedAt, 128),
    deadline: boundedText(posting.deadline, 256),
    image,
    imageUrl: image.url,
    imageSourceUrl: image.sourceUrl,
    imageProvenance: image.provenance,
    imageReviewState: image.reviewState,
  };
}

function boundedRawCompensation(
  value: RawJobPosting["pay"],
): RawJobPosting["pay"] {
  if (typeof value === "string") {
    return value.slice(0, MAX_CACHED_COMPENSATION_LENGTH);
  }
  if (!isRecord(value)) {
    return value;
  }
  return {
    ...value,
    original: boundedText(value["original"], MAX_CACHED_COMPENSATION_LENGTH),
    currency: boundedText(value["currency"], 32),
  };
}

function boundedRawLocation(
  value: RawJobPosting["location"],
): RawJobPosting["location"] {
  if (typeof value === "string") {
    return value.slice(0, MAX_CACHED_LOCATION_LENGTH);
  }
  if (!isRecord(value)) {
    return value;
  }
  return {
    ...value,
    raw: boundedText(value["raw"], MAX_CACHED_LOCATION_LENGTH),
    display: boundedText(value["display"], MAX_CACHED_LOCATION_LENGTH),
    address: boundedText(value["address"], MAX_CACHED_LOCATION_LENGTH),
    city: boundedText(value["city"], 256),
    region: boundedText(value["region"], 128),
    postalCode: boundedText(value["postalCode"], 64),
    country: boundedText(value["country"], 128),
  };
}

function boundedRawPosting(posting: RawJobPosting): RawJobPosting {
  return {
    ...posting,
    source: undefined,
    sourceId: boundedText(posting.sourceId, 256),
    externalId: boundedText(posting.externalId, 256),
    id: boundedText(posting.id, 256),
    title: boundedText(posting.title, MAX_CACHED_TITLE_LENGTH),
    employer: boundedText(posting.employer, MAX_CACHED_EMPLOYER_LENGTH),
    organization: boundedText(posting.organization, MAX_CACHED_EMPLOYER_LENGTH),
    url: safeStoredUrl(posting.url),
    applicationUrl: safeStoredUrl(posting.applicationUrl),
    description: boundedText(
      posting.description,
      MAX_CACHED_DESCRIPTION_LENGTH,
    ),
    location: boundedRawLocation(posting.location),
    pay: boundedRawCompensation(posting.pay),
    compensation: boundedRawCompensation(posting.compensation),
    postedAt: boundedText(posting.postedAt, 128),
    deadline: boundedText(posting.deadline, 256),
    image: undefined,
    imageUrl: undefined,
    imageSourceUrl: undefined,
    imageProvenance: undefined,
    imageReviewState: undefined,
  };
}

function boundPostings(
  postings: readonly NormalizedJobPosting[],
): NormalizedJobPosting[] {
  return postings.slice(0, MAX_CACHED_POSTINGS_PER_SOURCE).map(boundPosting);
}

function postingExternalId(
  record: RawJobPosting,
  sourceId: string,
): string | null {
  const explicit = readString(record["externalId"]);
  if (explicit) {
    return explicit;
  }

  const existingId = readString(record["id"]);
  const prefix = `${sourceId}:`;
  if (existingId?.startsWith(prefix)) {
    return existingId.slice(prefix.length);
  }

  return (
    existingId ??
    readString(record["applicationUrl"]) ??
    readString(record["url"])
  );
}

function sourcePayloadMatches(value: unknown, sourceId: string): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === "string") {
    return value === sourceId;
  }
  if (!isRecord(value)) {
    return false;
  }
  for (const key of ["sourceId", "id"] as const) {
    if (!(key in value)) {
      continue;
    }
    const declared = value[key];
    if (declared === null || declared === undefined) {
      continue;
    }
    if (readString(declared) !== sourceId) {
      return false;
    }
  }
  return true;
}

function postingPayloadMatches(value: unknown, sourceId: string): boolean {
  if (!isRecord(value)) {
    return false;
  }
  const declaredSourceId = value["sourceId"];
  return (
    sourcePayloadMatches(value["source"], sourceId) &&
    (declaredSourceId === null ||
      declaredSourceId === undefined ||
      readString(declaredSourceId) === sourceId)
  );
}

function normalizeStoredPosting(
  value: unknown,
  source: JobSource,
): NormalizedJobPosting | null {
  if (!isRecord(value)) {
    return null;
  }

  const raw = boundedRawPosting(
    value as RawJobPosting & Record<string, unknown>,
  );
  return normalizeJobPosting({
    ...raw,
    source,
    sourceId: source.sourceId,
    sector: source.sector,
    sourceTier: source.sourceTier,
    externalId: postingExternalId(raw, source.sourceId),
    image: source.image,
  });
}

/** Parse a Firestore/plain object without trusting collector-shaped values. */
export function parseJobPostingCacheDocument(
  value: unknown,
): JobPostingCacheDocument | null {
  if (!isRecord(value)) {
    return null;
  }

  const sourceId = readString(value["sourceId"]);
  if (!sourceId || !registrySourcesById.has(sourceId)) {
    return null;
  }

  if (!sourcePayloadMatches(value["source"], sourceId)) {
    return null;
  }

  const source = registrySource(sourceId);
  if (!source) {
    return null;
  }

  const rawPostings = Array.isArray(value["postings"]) ? value["postings"] : [];
  if (
    rawPostings.some(
      (posting) =>
        isRecord(posting) && !postingPayloadMatches(posting, sourceId),
    )
  ) {
    return null;
  }
  const postings = boundPostings(
    rawPostings
      .slice(0, MAX_CACHED_POSTINGS_PER_SOURCE)
      .map((posting) => normalizeStoredPosting(posting, source))
      .filter((posting): posting is NormalizedJobPosting => posting !== null),
  );
  const fetchedAt = normalizeTimestamp(value["fetchedAt"]);
  if (!fetchedAt) {
    return null;
  }

  const scan = normalizeScanMetadata(
    value["scan"] ?? value["sourceScanMetadata"],
  );
  const statusValue = readString(value["status"]);
  const status: JobPostingCacheStatus =
    statusValue === "healthy" ||
    statusValue === "quarantined" ||
    statusValue === "failed" ||
    statusValue === "empty"
      ? statusValue
      : "quarantined";

  return {
    sourceId,
    source,
    postings,
    fetchedAt,
    status,
    errorSummary: boundedErrorSummary(readString(value["errorSummary"])),
    scan,
  };
}

function sourceScanIsPublishable(scan: JobSourceScanMetadata): boolean {
  return (
    scan.deterministicNormalization === true && scan.activeEvidence === true
  );
}

function postingHasPublishableIdentity(posting: NormalizedJobPosting): boolean {
  return Boolean(trimOrNull(posting.title) && canonicalApplicationUrl(posting));
}

/** Shared strict freshness/deadline gate for seed and cached postings. */
export { isPostingActiveAtRead } from "@/jobs/activeEvidence";

function scorePosting(
  posting: NormalizedJobPosting,
  origin: "seed" | "cache",
): [number, number, number, number] {
  const sourceVerifiedAt = posting.source.verifiedAt
    ? new Date(posting.source.verifiedAt).getTime()
    : 0;
  return [
    SOURCE_TIER_WEIGHT[posting.sourceTier],
    origin === "cache" ? 1 : 0,
    Number.isNaN(sourceVerifiedAt) ? 0 : sourceVerifiedAt,
    posting.id ? posting.id.length : 0,
  ];
}

function comparePostingCandidates(
  left: { posting: NormalizedJobPosting; origin: "seed" | "cache" },
  right: { posting: NormalizedJobPosting; origin: "seed" | "cache" },
): number {
  const leftScore = scorePosting(left.posting, left.origin);
  const rightScore = scorePosting(right.posting, right.origin);
  for (let index = 0; index < leftScore.length; index += 1) {
    const leftValue = leftScore[index] ?? 0;
    const rightValue = rightScore[index] ?? 0;
    if (leftValue !== rightValue) {
      return leftValue - rightValue;
    }
  }

  const leftKey = `${left.posting.sourceId}:${left.posting.id ?? ""}`;
  const rightKey = `${right.posting.sourceId}:${right.posting.id ?? ""}`;
  return rightKey.localeCompare(leftKey);
}

function postingKeys(posting: NormalizedJobPosting): string[] {
  const keys: string[] = [];
  if (posting.id) {
    keys.push(`id:${posting.id}`);
  }
  const applicationUrl = canonicalApplicationUrl(posting);
  if (applicationUrl) {
    keys.push(`url:${applicationUrl}`);
  }
  return keys;
}

function preserveApprovedImage(
  winner: NormalizedJobPosting,
  contenders: readonly NormalizedJobPosting[],
): NormalizedJobPosting {
  const winnerImage = approvedImage(winner.image);
  const winnerSourceImage = approvedImage(winner.source.image);
  const contenderImages = contenders
    .flatMap((posting) => [
      approvedImage(posting.image),
      approvedImage(posting.source.image),
    ])
    .filter((image) => image.url);
  const retainedImage =
    [winnerSourceImage, winnerImage, ...contenderImages].find((image) =>
      localImagePath(image.url),
    ) ?? (winnerImage.url ? winnerImage : winnerSourceImage);
  if (retainedImage.url) {
    return {
      ...winner,
      image: retainedImage,
      imageUrl: retainedImage.url,
      imageSourceUrl: retainedImage.sourceUrl,
      imageProvenance: retainedImage.provenance,
      imageReviewState: retainedImage.reviewState,
    };
  }

  const fallback =
    contenderImages.find((image) => localImagePath(image.url)) ??
    contenderImages[0];
  if (!fallback?.url) {
    return winner;
  }

  return {
    ...winner,
    image: fallback,
    imageUrl: fallback.url,
    imageSourceUrl: fallback.sourceUrl,
    imageProvenance: fallback.provenance,
    imageReviewState: fallback.reviewState,
  };
}

function preserveSeedValidation(
  winner: NormalizedJobPosting,
  contenders: readonly NormalizedJobPosting[],
): NormalizedJobPosting {
  const validated = contenders.find(
    (posting) =>
      (posting as Partial<ValidatedSeedPosting>).activeAtSource === true,
  ) as Partial<ValidatedSeedPosting> | undefined;
  if (!validated) {
    return winner;
  }

  return {
    ...winner,
    activeAtSource: true,
    checkedAt: validated.checkedAt,
    validationEvidence: validated.validationEvidence,
    sourceProvenance: validated.sourceProvenance,
  } as NormalizedJobPosting;
}

/**
 * Reconcile seed and collector results without allowing a secondary source to
 * replace a canonical employer source. The function is pure and deterministic.
 */
export function reconcileJobPostings(
  seedPostings: readonly NormalizedJobPosting[],
  cachedPostings: readonly NormalizedJobPosting[],
): NormalizedJobPosting[] {
  type Candidate = { posting: NormalizedJobPosting; origin: "seed" | "cache" };
  const candidates: Candidate[] = [
    ...seedPostings.map((posting) => ({ posting, origin: "seed" as const })),
    ...cachedPostings.map((posting) => ({ posting, origin: "cache" as const })),
  ];
  const slots: Array<Candidate | null> = [];
  const keyToSlot = new Map<string, number>();

  const rebuildKeyIndex = () => {
    keyToSlot.clear();
    slots.forEach((entry, slot) => {
      if (!entry) {
        return;
      }
      for (const key of postingKeys(entry.posting)) {
        keyToSlot.set(key, slot);
      }
    });
  };

  for (const candidate of candidates) {
    const related = [
      ...new Set(
        postingKeys(candidate.posting)
          .map((key) => keyToSlot.get(key))
          .filter((slot): slot is number => slot !== undefined),
      ),
    ];

    if (related.length === 0) {
      slots.push(candidate);
      rebuildKeyIndex();
      continue;
    }

    const slot = Math.min(...related);
    const contenders = [
      candidate,
      ...related
        .map((relatedSlot) => slots[relatedSlot])
        .filter((entry): entry is Candidate => entry !== null),
    ];
    const winner = contenders.reduce((current, contender) =>
      comparePostingCandidates(current, contender) >= 0 ? current : contender,
    );
    const contenderPostings = contenders.map((contender) => contender.posting);
    slots[slot] = {
      ...winner,
      posting: preserveSeedValidation(
        preserveApprovedImage(winner.posting, contenderPostings),
        contenderPostings,
      ),
    };
    for (const relatedSlot of related) {
      if (relatedSlot !== slot) {
        slots[relatedSlot] = null;
      }
    }
    rebuildKeyIndex();
  }

  return slots
    .filter((candidate): candidate is Candidate => candidate !== null)
    .map(({ posting }) => posting);
}

export const mergeJobPostings = reconcileJobPostings;
export const mergeNormalizedJobPostings = reconcileJobPostings;

function isCacheDocumentFresh(
  document: JobPostingCacheDocument,
  now: Date,
  maxCacheAgeMs: number,
): boolean {
  const fetchedAt = new Date(document.fetchedAt);
  if (Number.isNaN(fetchedAt.getTime())) {
    return false;
  }
  const age = now.getTime() - fetchedAt.getTime();
  return age >= 0 && age <= maxCacheAgeMs;
}

function buildSeedResult(
  seedPostings: NormalizedJobPosting[],
  now: Date,
  metadata: Omit<
    JobSupplyReadMetadata,
    "readAt" | "seedPostingCount" | "cachedPostingCount"
  > & { cachedPostingCount?: number },
): JobSupplyResult {
  const activeSeed = seedPostings.filter(
    (posting) =>
      postingHasPublishableIdentity(posting) &&
      activeEvidenceGate(posting, now),
  );
  return {
    postings: reconcileJobPostings(activeSeed, []),
    metadata: {
      ...metadata,
      readAt: now.toISOString(),
      seedPostingCount: activeSeed.length,
      cachedPostingCount: metadata.cachedPostingCount ?? 0,
    },
  };
}

/** Read seed plus healthy cache; a cache outage returns the active seed corpus. */
export async function readJobSupply(
  options: ReadJobSupplyOptions = {},
): Promise<JobSupplyResult> {
  const now =
    options.now instanceof Date
      ? options.now
      : new Date(options.now ?? Date.now());
  const readAt = Number.isNaN(now.getTime()) ? new Date() : now;
  const seedPostings = buildSeedJobPostings();
  const adapter = options.cacheAdapter ?? firestoreJobPostingCacheAdapter;
  const maxCacheAgeMs = options.maxCacheAgeMs ?? DEFAULT_CACHE_MAX_AGE_MS;

  let documents: readonly JobPostingCacheDocument[];
  try {
    documents = await adapter.readAll();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn("readJobSupply cache read failed; using seed corpus", message);
    return buildSeedResult(seedPostings, readAt, {
      cacheReadStatus: "failed",
      cacheError: message.slice(0, 1_000),
      cacheDocumentsRead: 0,
      healthySourceCount: 0,
      quarantinedSourceCount: 0,
      failedSourceCount: 0,
      staleSourceCount: 0,
    });
  }

  const healthyDocuments: JobPostingCacheDocument[] = [];
  let staleSourceCount = 0;
  let quarantinedSourceCount = 0;
  let failedSourceCount = 0;

  for (const rawDocument of documents) {
    const document = parseJobPostingCacheDocument(rawDocument);
    if (!document) {
      quarantinedSourceCount += 1;
      continue;
    }
    if (document.status === "quarantined") {
      quarantinedSourceCount += 1;
      continue;
    }
    if (document.status === "failed") {
      failedSourceCount += 1;
      continue;
    }
    if (document.status !== "healthy") {
      continue;
    }
    if (!sourceScanIsPublishable(document.scan)) {
      quarantinedSourceCount += 1;
      continue;
    }
    if (!isCacheDocumentFresh(document, readAt, maxCacheAgeMs)) {
      staleSourceCount += 1;
      continue;
    }
    healthyDocuments.push(document);
  }

  const cachedPostings = healthyDocuments.flatMap((document) =>
    document.postings.filter(
      (posting) =>
        postingHasPublishableIdentity(posting) &&
        activeEvidenceGate(posting, readAt),
    ),
  );
  const activeSeed = seedPostings.filter(
    (posting) =>
      postingHasPublishableIdentity(posting) &&
      activeEvidenceGate(posting, readAt),
  );
  const postings = reconcileJobPostings(activeSeed, cachedPostings);

  return {
    postings,
    metadata: {
      readAt: readAt.toISOString(),
      cacheReadStatus: documents.length === 0 ? "empty" : "healthy",
      cacheError: null,
      cacheDocumentsRead: documents.length,
      healthySourceCount: healthyDocuments.length,
      quarantinedSourceCount,
      failedSourceCount,
      staleSourceCount,
      seedPostingCount: activeSeed.length,
      cachedPostingCount: cachedPostings.length,
    },
  };
}

/** Public snapshot reader shared by `/jobs` and `/api/jobs`. */
export function readPublishedJobSupply(
  options: Pick<ReadJobSupplyOptions, "now"> = {},
): Promise<JobSupplyResult> {
  const requestedNow =
    options.now instanceof Date
      ? options.now
      : new Date(options.now ?? Date.now());
  const now = Number.isNaN(requestedNow.getTime()) ? new Date() : requestedNow;
  const postings = PUBLISHED_JOBS_SNAPSHOT.jobs.filter(
    (posting) =>
      postingHasPublishableIdentity(posting) &&
      activeEvidenceGate(posting, now),
  );
  return Promise.resolve({
    postings,
    metadata: {
      readAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      cacheReadStatus: "healthy",
      cacheError: null,
      cacheDocumentsRead: 0,
      healthySourceCount: PUBLISHED_JOBS_SNAPSHOT.coverage.healthySourceCount,
      quarantinedSourceCount:
        PUBLISHED_JOBS_SNAPSHOT.coverage.retainedSourceCount,
      failedSourceCount: PUBLISHED_JOBS_SNAPSHOT.coverage.failedSourceCount,
      staleSourceCount: 0,
      seedPostingCount: postings.length,
      cachedPostingCount: 0,
    },
  });
}

/** Convenience API for callers that only need normalized postings. */
export async function getJobSupply(
  options: ReadJobSupplyOptions = {},
): Promise<NormalizedJobPosting[]> {
  return (await readJobSupply(options)).postings;
}

function serializedByteLength(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function assertCacheDocumentFits(document: JobPostingCacheDocument): void {
  const bytes = serializedByteLength(document);
  if (bytes > MAX_CACHE_DOCUMENT_BYTES) {
    throw new Error(
      `job posting cache document exceeds ${MAX_CACHE_DOCUMENT_BYTES} bytes (${bytes})`,
    );
  }
}

function sourceIdForWrite(input: WriteJobPostingCacheInput): string {
  const firstPostingSource = input.postings[0]?.source;
  const sourceId =
    readString(input.sourceId) ??
    sourceIdFromValue(input.source) ??
    sourceIdFromValue(firstPostingSource);
  if (!sourceId || !registrySourcesById.has(sourceId)) {
    throw new Error(`unknown job source: ${sourceId ?? "missing-source-id"}`);
  }
  if (!sourcePayloadMatches(input.source, sourceId)) {
    throw new Error(`job source metadata does not match sourceId: ${sourceId}`);
  }
  for (const posting of input.postings) {
    if (!postingPayloadMatches(posting, sourceId)) {
      throw new Error(
        `job posting source metadata does not match sourceId: ${sourceId}`,
      );
    }
  }
  return sourceId;
}

/** Normalize and persist one bounded source document. */
export async function writeJobPostingCache(
  input: WriteJobPostingCacheInput,
  adapter: JobPostingCacheAdapter = firestoreJobPostingCacheAdapter,
): Promise<JobPostingCacheDocument> {
  const sourceId = sourceIdForWrite(input);
  const source = registrySource(sourceId);
  if (!source) {
    throw new Error(`unknown job source: ${sourceId}`);
  }
  const boundedInputs = input.postings
    .slice(0, MAX_CACHED_POSTINGS_PER_SOURCE)
    .map(boundedRawPosting);
  const normalizedPostings = boundPostings(
    boundedInputs.map((posting) =>
      normalizeJobPosting({
        ...posting,
        source,
        sourceId,
        sector: source.sector,
        sourceTier: source.sourceTier,
        image: source.image,
      }),
    ),
  );
  const scan = normalizeScanMetadata(input.scan);
  const requestedStatus = input.status;
  const allPostingsHaveIdentity = normalizedPostings.every(
    postingHasPublishableIdentity,
  );
  const canPublish = sourceScanIsPublishable(scan) && allPostingsHaveIdentity;
  const status: JobPostingCacheStatus =
    requestedStatus === "failed"
      ? "failed"
      : requestedStatus === "empty" || normalizedPostings.length === 0
        ? "empty"
        : requestedStatus === "quarantined"
          ? "quarantined"
          : canPublish
            ? "healthy"
            : "quarantined";
  const fetchedAt =
    normalizeTimestamp(input.fetchedAt) ?? new Date().toISOString();
  const errorSummary =
    boundedErrorSummary(input.errorSummary) ??
    (status === "quarantined"
      ? "collector result withheld until deterministic normalization and active evidence are present"
      : null);
  const document: JobPostingCacheDocument = {
    sourceId,
    source,
    postings: normalizedPostings,
    fetchedAt,
    status,
    errorSummary,
    scan,
  };

  assertCacheDocumentFits(document);
  // A non-healthy scan is diagnostic state, not permission to erase the last
  // healthy source document. The caller can retain this returned document for
  // logging/quarantine storage without writing it to the publication cache.
  if (status === "healthy") {
    await adapter.writeSource(document);
  }
  return document;
}

/** Production adapter; tests should inject an in-memory adapter instead. */
export const firestoreJobPostingCacheAdapter: JobPostingCacheAdapter = {
  async readAll() {
    const snapshot = await adminDb
      .collection(JOB_POSTING_CACHE_COLLECTION)
      .get();
    return snapshot.docs
      .map((doc) => parseJobPostingCacheDocument(doc.data() as unknown))
      .filter(
        (document): document is JobPostingCacheDocument => document !== null,
      );
  },

  async writeSource(document) {
    await adminDb
      .collection(JOB_POSTING_CACHE_COLLECTION)
      .doc(safeCacheDocumentId(document.sourceId))
      .set(document);
  },
};

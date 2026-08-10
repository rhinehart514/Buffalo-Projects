#!/usr/bin/env node

/**
 * Generate the typed Buffalo/WNY job-source registry used by the web app.
 *
 * Inputs are research artifacts, never runtime dependencies:
 *   gtm/jobs-research/wave3-canonical-source-registry.json
 *   gtm/jobs-research/wave3-image-candidate-audit.json
 *   gtm/jobs-research/wave5-source-taxonomy.json (optional while taxonomy is being prepared)
 *
 * Run from the repository root:
 *   node apps/web/scripts/generate-job-source-data.mjs
 *
 * The generated module deliberately contains no fetch, Firestore, or other
 * network/runtime collection behavior. Every source and image URL is checked
 * during generation so the committed data stays auditable and deterministic.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const appRoot = join(dirname(__filename), "..");
const repoRoot = join(appRoot, "..", "..");

const REGISTRY_PATH = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave3-canonical-source-registry.json",
);
const IMAGE_AUDIT_PATH = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave3-image-candidate-audit.json",
);
const TAXONOMY_PATH = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave5-source-taxonomy.json",
);
const OVERLAY_43NORTH_PATH = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave11-43north.json",
);
const OUT_PATH = join(appRoot, "src", "data", "job-sources.ts");

const SOURCE_TIERS = new Set([
  "canonical-employer",
  "official-public",
  "official-program",
  "staffing-agency",
  "local-board",
  "secondary",
]);
const IMAGE_RECOMMENDATIONS = new Set([
  "usable-contextually",
  "logo-only",
  "needs-review",
  "reject",
]);
const APPROVED_IMAGE_RECOMMENDATIONS = new Set([
  "usable-contextually",
  "logo-only",
]);
const SOURCE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const readJson = (path, { optional = false } = {}) => {
  if (!existsSync(path)) {
    if (optional) return null;
    throw new Error(`Missing required research input: ${path}`);
  }

  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(
      `Could not parse JSON input ${path}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

const fail = (message) => {
  throw new Error(message);
};

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const requireString = (value, label) => {
  if (typeof value !== "string" || value.trim() === "") {
    fail(`${label} must be a non-empty string`);
  }
  return value;
};

const requireHttpsUrl = (value, label) => {
  const raw = requireString(value, label);
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    fail(`${label} is not a valid URL: ${raw}`);
  }
  if (parsed.protocol !== "https:") {
    fail(`${label} must use HTTPS: ${raw}`);
  }
  return raw;
};

const optionalString = (value, label) => {
  if (value === null || value === undefined) return null;
  return requireString(value, label);
};

const assertArray = (value, label) => {
  if (!Array.isArray(value)) fail(`${label} must be an array`);
  return value;
};

const assertUnique = (values, label) => {
  const seen = new Set();
  for (const value of values) {
    if (seen.has(value)) fail(`Duplicate ${label}: ${value}`);
    seen.add(value);
  }
};

const registry = readJson(REGISTRY_PATH);
const imageAudit = readJson(IMAGE_AUDIT_PATH);
const taxonomy = readJson(TAXONOMY_PATH, { optional: true });
const overlay43North = readJson(OVERLAY_43NORTH_PATH);

if (!isRecord(registry) || !Array.isArray(registry.sources)) {
  fail("Canonical source registry must contain a sources array");
}
if (!isRecord(imageAudit) || !Array.isArray(imageAudit.candidates)) {
  fail("Image candidate audit must contain a candidates array");
}
if (
  taxonomy !== null &&
  (!isRecord(taxonomy) || !Array.isArray(taxonomy.mappings))
) {
  fail("Optional source taxonomy must contain a mappings array");
}
if (!isRecord(overlay43North)) {
  fail("43North overlay must contain an object");
}
const overlayVerifiedAt = requireString(
  overlay43North.verifiedAt,
  "43North overlay verifiedAt",
);
if (!ISO_DATE_PATTERN.test(overlayVerifiedAt)) {
  fail(`43North overlay verifiedAt must be YYYY-MM-DD: ${overlayVerifiedAt}`);
}
const overlaySourceUrl = requireHttpsUrl(
  overlay43North.sourceUrl,
  "43North overlay sourceUrl",
);
const overlayOrganization = requireString(
  overlay43North.organization,
  "43North overlay organization",
);
const overlayCount = overlay43North.activeListingCount;
if (
  typeof overlayCount !== "number" ||
  !Number.isInteger(overlayCount) ||
  overlayCount < 0 ||
  !/snapshot/i.test(String(overlay43North.activeListingCountKind ?? ""))
) {
  fail("43North overlay activeListingCount must be an integer snapshot count");
}
if (!isRecord(registry.metadata)) {
  fail("Canonical source registry must contain metadata");
}
const registryVerifiedAt = requireString(
  registry.metadata.verifiedAt,
  "registry metadata.verifiedAt",
);
if (!ISO_DATE_PATTERN.test(registryVerifiedAt)) {
  fail(
    `Registry metadata.verifiedAt must be YYYY-MM-DD: ${registryVerifiedAt}`,
  );
}
for (const field of [
  "rawSourceCount",
  "canonicalSourceCount",
  "duplicatesMerged",
]) {
  if (
    typeof registry.metadata[field] !== "number" ||
    !Number.isInteger(registry.metadata[field]) ||
    registry.metadata[field] < 0
  ) {
    fail(`Registry metadata.${field} must be a non-negative integer`);
  }
}
const imageAuditVersion = requireString(
  imageAudit.schemaVersion,
  "image audit schemaVersion",
);

const sources = registry.sources;
const sourceIds = sources.map((source) => source.id);
const sourceUrls = sources.map((source) => source.sourceUrl);
assertUnique(sourceIds, "source id");
assertUnique(sourceUrls, "source URL");

for (const source of sources) {
  if (!isRecord(source)) fail("Every canonical source must be an object");
  const id = requireString(source.id, "source.id");
  if (!SOURCE_ID_PATTERN.test(id)) {
    fail(`Source id is not a stable lowercase slug: ${id}`);
  }
  requireHttpsUrl(source.sourceUrl, `source ${id} sourceUrl`);
  requireString(source.organization, `source ${id} organization`);
  requireString(source.sourceType, `source ${id} sourceType`);
  requireString(source.platform, `source ${id} platform`);
  requireString(source.verifiedAt, `source ${id} verifiedAt`);
  if (!ISO_DATE_PATTERN.test(source.verifiedAt)) {
    fail(`Source ${id} verifiedAt must be YYYY-MM-DD: ${source.verifiedAt}`);
  }
  requireString(source.automationApproach, `source ${id} automationApproach`);
  requireString(
    source.robotsTermsUncertainty,
    `source ${id} robotsTermsUncertainty`,
  );
  if (!SOURCE_TIERS.has(source.sourceTier)) {
    fail(`Source ${id} has unknown sourceTier: ${source.sourceTier}`);
  }
  assertArray(source.category, `source ${id} category`);
  assertArray(source.geography, `source ${id} geography`);
  assertArray(
    source.representativeOpenings,
    `source ${id} representativeOpenings`,
  );

  if (
    source.activeListingCount !== null &&
    (typeof source.activeListingCount !== "number" ||
      !Number.isInteger(source.activeListingCount) ||
      source.activeListingCount < 0)
  ) {
    fail(
      `Source ${id} activeListingCount must be a non-negative integer or null`,
    );
  }
  if (source.activeListingCountClaims !== undefined) {
    assertArray(
      source.activeListingCountClaims,
      `source ${id} activeListingCountClaims`,
    );
    for (const claim of source.activeListingCountClaims) {
      if (typeof claim !== "number" || !Number.isInteger(claim) || claim < 0) {
        fail(`Source ${id} has an invalid activeListingCountClaims value`);
      }
    }
  }

  for (const opening of source.representativeOpenings) {
    if (!isRecord(opening))
      fail(`Source ${id} has a malformed representative opening`);
    requireString(opening.title, `opening title for source ${id}`);
    requireHttpsUrl(opening.url, `opening URL for source ${id}`);
    optionalString(opening.pay, `opening pay for source ${id}`);
    optionalString(opening.location, `opening location for source ${id}`);
    optionalString(opening.deadline, `opening deadline for source ${id}`);
  }

  if (source.imageCandidate !== null && source.imageCandidate !== undefined) {
    if (!isRecord(source.imageCandidate)) {
      fail(`Source ${id} imageCandidate must be an object or null`);
    }
    if (
      source.imageCandidate.url !== null &&
      source.imageCandidate.url !== undefined
    ) {
      requireHttpsUrl(
        source.imageCandidate.url,
        `source ${id} imageCandidate.url`,
      );
      requireHttpsUrl(
        source.imageCandidate.sourceUrl,
        `source ${id} imageCandidate.sourceUrl`,
      );
    } else if (
      source.imageCandidate.sourceUrl !== null &&
      source.imageCandidate.sourceUrl !== undefined
    ) {
      requireHttpsUrl(
        source.imageCandidate.sourceUrl,
        `source ${id} imageCandidate.sourceUrl`,
      );
    }
  }
}

const OVERLAY_43NORTH_SOURCE_ID = "43north-jobs-43north-org-jobs";
if (sources.some((source) => source.sourceUrl === overlaySourceUrl)) {
  fail(
    `43North overlay source URL already exists in the canonical registry: ${overlaySourceUrl}`,
  );
}
if (sources.some((source) => source.id === OVERLAY_43NORTH_SOURCE_ID)) {
  fail(
    `43North overlay source id already exists in the canonical registry: ${OVERLAY_43NORTH_SOURCE_ID}`,
  );
}

const overlayTrustBoundary = requireString(
  overlay43North.portfolioEmployerAttribution?.interpretation,
  "43North overlay portfolioEmployerAttribution.interpretation",
);
const overlayRobotsUncertainty = requireString(
  overlay43North.robotsTermsUncertainty?.uncertainty,
  "43North overlay robotsTermsUncertainty.uncertainty",
);
const overlayOpenings = assertArray(
  overlay43North.representativeCurrentOpenings,
  "43North overlay representativeCurrentOpenings",
).map((opening, index) => {
  if (!isRecord(opening)) {
    fail(`43North overlay opening ${index} must be an object`);
  }
  const title = requireString(
    opening.title,
    `43North overlay opening ${index} title`,
  );
  const url = requireHttpsUrl(
    opening.canonicalApplicationUrl ?? opening.url,
    `43North overlay opening ${index} url`,
  );
  return {
    title,
    url,
    pay: optionalString(opening.pay, `43North overlay opening ${index} pay`),
    location: optionalString(
      opening.location,
      `43North overlay opening ${index} location`,
    ),
    deadline: optionalString(
      opening.deadline,
      `43North overlay opening ${index} deadline`,
    ),
    applicationUrl: url,
    externalId: optionalString(
      opening.jobId,
      `43North overlay opening ${index} jobId`,
    ),
    employer: optionalString(
      opening.portfolioEmployer,
      `43North overlay opening ${index} portfolioEmployer`,
    ),
    employerDomain: optionalString(
      opening.companyDomain,
      `43North overlay opening ${index} companyDomain`,
    ),
    employerAttribution: overlayTrustBoundary,
    postedAt: optionalString(
      opening.postedAt,
      `43North overlay opening ${index} postedAt`,
    ),
    payEvidence: optionalString(
      opening.payEvidence,
      `43North overlay opening ${index} payEvidence`,
    ),
  };
});

const overlaySource = {
  id: OVERLAY_43NORTH_SOURCE_ID,
  organization: overlayOrganization,
  sourceUrl: overlaySourceUrl,
  sourceType: overlay43North.sourceType,
  category: ["local-board", "technology", "multi-sector-board"],
  geography: [overlay43North.geography],
  platform: overlay43North.platform,
  activeListingCount: overlayCount,
  activeListingCountClaims: [overlayCount],
  activeListingCountKind: overlay43North.activeListingCountKind,
  activeListingCountEvidence: overlay43North.activeListingCountEvidence,
  representativeOpenings: overlayOpenings,
  imageCandidate: null,
  imageCandidateAuditNote:
    "No cached 43North image: the overlay's direct SVG/logo candidates were not in the approved image audit, so no approval is inferred. A future cache requires a fresh audit and raster/type validation.",
  verifiedAt: overlayVerifiedAt,
  automationApproach: overlay43North.automationApproach,
  robotsTermsUncertainty: overlayRobotsUncertainty,
  sourceTier: "local-board",
  feedRelation:
    "43North-managed portfolio board overlay; employer attribution remains board-provided.",
  platformEvidence: overlay43North.platformEvidence,
  boardTrustBoundary: overlayTrustBoundary,
  observedCounts: overlay43North.observedCounts,
};

const overlayTaxonomyMapping = {
  sourceId: OVERLAY_43NORTH_SOURCE_ID,
  organization: overlayOrganization,
  sourceTier: "local-board",
  sectors: ["technology", "multi-sector-board"],
  defaultOpportunityKinds: ["job", "internship"],
  geographyScope: [
    "Buffalo",
    "New York State / multi-region",
    "Remote / New York eligible",
  ],
  automationReadiness: "assisted",
  priority: "P1",
};

const auditCandidates = imageAudit.candidates;
const imageRecommendations = new Set();
const auditByImageUrl = new Map();
for (const candidate of auditCandidates) {
  if (!isRecord(candidate))
    fail("Every image audit candidate must be an object");
  const imageUrl = requireHttpsUrl(
    candidate.imageUrl,
    "image candidate imageUrl",
  );
  requireHttpsUrl(candidate.imageSourceUrl, "image candidate imageSourceUrl");
  if (!IMAGE_RECOMMENDATIONS.has(candidate.recommendation)) {
    fail(`Unknown image recommendation: ${candidate.recommendation}`);
  }
  imageRecommendations.add(candidate.recommendation);
  const existing = auditByImageUrl.get(imageUrl);
  if (existing && existing.recommendation !== candidate.recommendation) {
    fail(`Conflicting image recommendations for ${imageUrl}`);
  }
  auditByImageUrl.set(imageUrl, candidate);
  if (APPROVED_IMAGE_RECOMMENDATIONS.has(candidate.recommendation)) {
    if (candidate.httpStatus !== 200) {
      fail(`Approved image candidate must have HTTP 200: ${imageUrl}`);
    }
    requireString(
      candidate.likelyKind,
      `approved image likelyKind for ${imageUrl}`,
    );
    requireString(
      candidate.contentType,
      `approved image contentType for ${imageUrl}`,
    );
    requireHttpsUrl(
      candidate.finalUrl,
      `approved image finalUrl for ${imageUrl}`,
    );
    if (typeof candidate.directPublisherRelationship !== "string") {
      fail(
        `Approved image candidate must retain publisher relationship: ${imageUrl}`,
      );
    }
    if (typeof candidate.uncertainty !== "string") {
      fail(`Approved image candidate must retain uncertainty: ${imageUrl}`);
    }
    if (candidate.dimensions !== null && candidate.dimensions !== undefined) {
      if (!isRecord(candidate.dimensions)) {
        fail(
          `Approved image dimensions must be an object or null: ${imageUrl}`,
        );
      }
      for (const field of ["width", "height", "aspectRatio"]) {
        if (typeof candidate.dimensions[field] !== "number") {
          fail(
            `Approved image dimensions.${field} must be numeric: ${imageUrl}`,
          );
        }
      }
      requireString(
        candidate.dimensions.format,
        `approved image format for ${imageUrl}`,
      );
    }
  }
}

const taxonomyMappings = new Map();
let taxonomyVersion = null;
if (taxonomy !== null) {
  taxonomyVersion = requireString(
    taxonomy.metadata?.taxonomyVersion,
    "taxonomy metadata.taxonomyVersion",
  );
  const mappings = taxonomy.mappings;
  for (const mapping of mappings) {
    if (!isRecord(mapping)) fail("Every taxonomy mapping must be an object");
    const sourceId = requireString(
      mapping.sourceId,
      "taxonomy mapping sourceId",
    );
    if (taxonomyMappings.has(sourceId)) {
      fail(`Duplicate taxonomy mapping sourceId: ${sourceId}`);
    }
    if (!sourceIds.includes(sourceId)) {
      fail(`Taxonomy mapping references unknown source id: ${sourceId}`);
    }
    const source = sources.find((candidate) => candidate.id === sourceId);
    if (mapping.organization !== source.organization) {
      fail(`Taxonomy organization mismatch for ${sourceId}`);
    }
    if (mapping.sourceTier !== source.sourceTier) {
      fail(`Taxonomy sourceTier mismatch for ${sourceId}`);
    }
    assertArray(mapping.sectors, `taxonomy ${sourceId} sectors`);
    assertArray(
      mapping.defaultOpportunityKinds,
      `taxonomy ${sourceId} defaultOpportunityKinds`,
    );
    assertArray(mapping.geographyScope, `taxonomy ${sourceId} geographyScope`);
    requireString(
      mapping.automationReadiness,
      `taxonomy ${sourceId} automationReadiness`,
    );
    requireString(mapping.priority, `taxonomy ${sourceId} priority`);
    taxonomyMappings.set(sourceId, mapping);
  }
  for (const sourceId of sourceIds) {
    if (!taxonomyMappings.has(sourceId)) {
      fail(
        `Taxonomy is present but missing mapping for source id: ${sourceId}`,
      );
    }
  }
}
taxonomyMappings.set(OVERLAY_43NORTH_SOURCE_ID, overlayTaxonomyMapping);

const findApprovedImage = (source) => {
  const rawCandidate = source.imageCandidate;
  if (!rawCandidate) return null;

  const exact = auditByImageUrl.get(rawCandidate.url);
  if (exact && APPROVED_IMAGE_RECOMMENDATIONS.has(exact.recommendation)) {
    return exact;
  }

  const contextual = auditCandidates
    .filter(
      (candidate) =>
        candidate.organization === source.organization &&
        candidate.imageSourceUrl === rawCandidate.sourceUrl &&
        APPROVED_IMAGE_RECOMMENDATIONS.has(candidate.recommendation),
    )
    .sort((left, right) => {
      const recommendationRank = (value) =>
        value === "usable-contextually" ? 0 : 1;
      return (
        recommendationRank(left.recommendation) -
          recommendationRank(right.recommendation) ||
        left.imageUrl.localeCompare(right.imageUrl)
      );
    });
  return contextual[0] ?? null;
};

const normalizeImageCandidate = (candidate) => {
  if (!candidate) return null;
  const dimensions = isRecord(candidate.dimensions)
    ? {
        width: candidate.dimensions.width,
        height: candidate.dimensions.height,
        format: candidate.dimensions.format,
        aspectRatio: candidate.dimensions.aspectRatio,
      }
    : null;
  return {
    url: candidate.imageUrl,
    sourceUrl: candidate.imageSourceUrl,
    recommendation: candidate.recommendation,
    likelyKind: candidate.likelyKind,
    directPublisherRelationship: candidate.directPublisherRelationship,
    uncertainty: candidate.uncertainty,
    httpStatus: candidate.httpStatus,
    contentType: candidate.contentType,
    finalUrl: candidate.finalUrl,
    dimensions,
  };
};

const compactSource = (source) => {
  const mapping = taxonomyMappings.get(source.id);
  const normalized = {
    id: source.id,
    organization: source.organization,
    sourceUrl: source.sourceUrl,
    sourceType: source.sourceType,
    category: source.category,
    geography: source.geography,
    platform: source.platform,
    activeListingCount: source.activeListingCount,
    representativeOpenings: source.representativeOpenings.map((opening) => ({
      title: opening.title,
      url: opening.url,
      pay: opening.pay ?? null,
      location: opening.location ?? null,
      deadline: opening.deadline ?? null,
      ...(opening.applicationUrl !== undefined
        ? { applicationUrl: opening.applicationUrl }
        : {}),
      ...(opening.externalId !== undefined
        ? { externalId: opening.externalId }
        : {}),
      ...(opening.employer !== undefined ? { employer: opening.employer } : {}),
      ...(opening.employerDomain !== undefined
        ? { employerDomain: opening.employerDomain }
        : {}),
      ...(opening.employerAttribution !== undefined
        ? { employerAttribution: opening.employerAttribution }
        : {}),
      ...(opening.postedAt !== undefined ? { postedAt: opening.postedAt } : {}),
      ...(opening.payEvidence !== undefined
        ? { payEvidence: opening.payEvidence }
        : {}),
    })),
    imageCandidate: normalizeImageCandidate(findApprovedImage(source)),
    verifiedAt: source.verifiedAt,
    automationApproach: source.automationApproach,
    robotsTermsUncertainty: source.robotsTermsUncertainty,
    sourceTier: source.sourceTier,
    feedRelation: source.feedRelation,
  };

  if (source.activeListingCountClaims !== undefined) {
    normalized.activeListingCountClaims = source.activeListingCountClaims;
  }
  if (source.mergedOrganizations !== undefined) {
    normalized.mergedOrganizations = source.mergedOrganizations;
  }
  if (source.mergedSourceUrls !== undefined) {
    normalized.mergedSourceUrls = source.mergedSourceUrls;
  }
  if (source.relatedFeedIds !== undefined) {
    normalized.relatedFeedIds = source.relatedFeedIds;
  }
  if (source.activeListingCountKind !== undefined) {
    normalized.activeListingCountKind = source.activeListingCountKind;
  }
  if (source.activeListingCountEvidence !== undefined) {
    normalized.activeListingCountEvidence = source.activeListingCountEvidence;
  }
  if (source.platformEvidence !== undefined) {
    normalized.platformEvidence = source.platformEvidence;
  }
  if (source.boardTrustBoundary !== undefined) {
    normalized.boardTrustBoundary = source.boardTrustBoundary;
  }
  if (source.observedCounts !== undefined) {
    normalized.observedCounts = source.observedCounts;
  }
  if (source.imageCandidateAuditNote !== undefined) {
    normalized.imageCandidateAuditNote = source.imageCandidateAuditNote;
  }
  if (mapping) {
    normalized.sectors = mapping.sectors;
    normalized.opportunityKinds = mapping.defaultOpportunityKinds;
    normalized.geographyScope = mapping.geographyScope;
    normalized.automationReadiness = mapping.automationReadiness;
    normalized.priority = mapping.priority;
  }
  return normalized;
};

const normalizedSources = [...sources, overlaySource]
  .sort((left, right) => left.id.localeCompare(right.id))
  .map(compactSource);
assertUnique(
  normalizedSources.map((source) => source.id),
  "generated source id",
);
assertUnique(
  normalizedSources.map((source) => source.sourceUrl),
  "generated source URL",
);

const lit = (value) => JSON.stringify(value, null, 2);

const fileBody = `// AUTO-GENERATED by apps/web/scripts/generate-job-source-data.mjs — do not edit by hand.
// Sources: wave3-canonical-source-registry.json, wave3-image-candidate-audit.json${taxonomy ? ", wave5-source-taxonomy.json" : ""}, wave11-43north.json.
// Regenerate with: node apps/web/scripts/generate-job-source-data.mjs

export type SourceTier =
  | "canonical-employer"
  | "official-public"
  | "official-program"
  | "staffing-agency"
  | "local-board"
  | "secondary";

export type SourceSector =
  | "education"
  | "healthcare"
  | "public-service"
  | "arts-culture"
  | "nonprofit-community"
  | "finance-insurance"
  | "professional-services"
  | "technology"
  | "manufacturing"
  | "construction-trades"
  | "energy-utilities"
  | "logistics-transportation"
  | "retail-hospitality-food"
  | "media"
  | "training-apprenticeship"
  | "multi-sector-board";

export type OpportunityKind =
  | "job"
  | "internship"
  | "apprenticeship"
  | "civil-service-job"
  | "civil-service-exam"
  | "training"
  | "contract"
  | "temporary";

export type AutomationReadiness = "automatic" | "assisted" | "manual";
export type Priority = "P0" | "P1" | "P2";
export type ImageRecommendation = "usable-contextually" | "logo-only";

export interface JobOpening {
  title: string;
  url: string;
  pay: string | null;
  location: string | null;
  deadline: string | null;
  applicationUrl?: string;
  externalId?: string | null;
  employer?: string | null;
  employerDomain?: string | null;
  employerAttribution?: string;
  postedAt?: string | null;
  payEvidence?: string | null;
}

export interface JobSourceImageCandidate {
  url: string;
  sourceUrl: string;
  recommendation: ImageRecommendation;
  likelyKind: string;
  directPublisherRelationship: string;
  uncertainty: string;
  httpStatus: number;
  contentType: string;
  finalUrl: string;
  dimensions: {
    width: number;
    height: number;
    format: string;
    aspectRatio: number;
  } | null;
}

export interface JobSource {
  id: string;
  organization: string;
  sourceUrl: string;
  sourceType: string;
  category: readonly string[];
  geography: readonly string[];
  platform: string;
  activeListingCount: number | null;
  activeListingCountClaims?: readonly number[];
  activeListingCountKind?: string;
  activeListingCountEvidence?: string;
  representativeOpenings: readonly JobOpening[];
  imageCandidate: JobSourceImageCandidate | null;
  imageCandidateAuditNote?: string;
  verifiedAt: string;
  automationApproach: string;
  robotsTermsUncertainty: string;
  sourceTier: SourceTier;
  feedRelation: string;
  platformEvidence?: readonly string[];
  boardTrustBoundary?: string;
  observedCounts?: Readonly<Record<string, number>>;
  mergedOrganizations?: readonly string[];
  mergedSourceUrls?: readonly string[];
  relatedFeedIds?: readonly string[];
  sectors?: readonly SourceSector[];
  opportunityKinds?: readonly OpportunityKind[];
  geographyScope?: readonly string[];
  automationReadiness?: AutomationReadiness;
  priority?: Priority;
}

export interface JobSourceRegistryMetadata {
  name: string;
  scope: string;
  verifiedAt: string;
  rawSourceCount: number;
  canonicalSourceCount: number;
  sourceCount: number;
  overlaySourceCount: number;
  duplicatesMerged: number;
  taxonomyVersion: string | null;
  imageAuditVersion: string;
}

export const JOB_SOURCE_REGISTRY_METADATA = ${lit({
  name: registry.metadata?.name ?? "Buffalo/WNY employment source registry",
  scope: registry.metadata?.scope ?? "Canonical Buffalo/WNY employment sources",
  verifiedAt: registryVerifiedAt,
  rawSourceCount: registry.metadata.rawSourceCount,
  canonicalSourceCount: registry.metadata.canonicalSourceCount,
  sourceCount: normalizedSources.length,
  overlaySourceCount: 1,
  duplicatesMerged: registry.metadata.duplicatesMerged,
  taxonomyVersion,
  imageAuditVersion,
})} satisfies JobSourceRegistryMetadata;

export const JOB_SOURCES = ${lit(normalizedSources)} satisfies readonly JobSource[];

export const JOB_SOURCE_REGISTRY = JOB_SOURCES;

export const JOB_SOURCE_BY_ID: Readonly<Record<string, JobSource>> =
  Object.fromEntries(JOB_SOURCES.map((source) => [source.id, source]));
`;

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, fileBody, "utf8");

const approvedImageCount = normalizedSources.filter(
  (source) => source.imageCandidate !== null,
).length;
console.log(
  `Generated ${normalizedSources.length} job sources (${approvedImageCount} approved image candidates) -> ${OUT_PATH}`,
);

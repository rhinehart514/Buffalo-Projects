#!/usr/bin/env node

/**
 * Build the deterministic Buffalo/WNY public jobs seed corpus.
 *
 * This generator consumes the five wave1 source files plus their opening
 * validations, the wave11 43North validation overlay, the canonical source
 * registry/taxonomy, the image audit, and the high-confidence opening dedup
 * audit. It never fetches or submits
 * anything: network collection remains outside the application and this
 * script only reads research artifacts and writes the two generated outputs.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const appRoot = join(dirname(__filename), "..");
const repoRoot = join(appRoot, "..", "..");

const INPUTS = {
  wave1: [
    {
      name: "wave1-education-nonprofit",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave1-education-nonprofit.json",
      ),
      prefix: "wave1-education",
    },
    {
      name: "wave1-healthcare",
      path: join(repoRoot, "gtm", "jobs-research", "wave1-healthcare.json"),
      prefix: "wave1-healthcare",
    },
    {
      name: "wave1-private-services",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave1-private-services.json",
      ),
      prefix: "wave1-private-services",
    },
    {
      name: "wave1-public-sector",
      path: join(repoRoot, "gtm", "jobs-research", "wave1-public-sector.json"),
      prefix: "wave1-public-sector",
    },
    {
      name: "wave1-trades-manufacturing",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave1-trades-manufacturing.json",
      ),
      prefix: "wave1-trades",
    },
  ],
  registryPath: join(
    repoRoot,
    "gtm",
    "jobs-research",
    "wave3-canonical-source-registry.json",
  ),
  taxonomyPath: join(
    repoRoot,
    "gtm",
    "jobs-research",
    "wave5-source-taxonomy.json",
  ),
  imageAuditPath: join(
    repoRoot,
    "gtm",
    "jobs-research",
    "wave3-image-candidate-audit.json",
  ),
  dedupPath: join(
    repoRoot,
    "gtm",
    "jobs-research",
    "wave4-opening-dedup-audit.json",
  ),
  validations: [
    {
      name: "wave3-education-opening-validation",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave3-education-opening-validation.json",
      ),
      wave1Name: "wave1-education-nonprofit",
    },
    {
      name: "wave3-healthcare-opening-validation",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave3-healthcare-opening-validation.json",
      ),
      wave1Name: "wave1-healthcare",
    },
    {
      name: "wave4-private-opening-validation",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave4-private-opening-validation.json",
      ),
      wave1Name: "wave1-private-services",
    },
    {
      name: "wave5-public-opening-validation",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave5-public-opening-validation.json",
      ),
      wave1Name: "wave1-public-sector",
    },
    {
      name: "wave3-trades-opening-validation",
      path: join(
        repoRoot,
        "gtm",
        "jobs-research",
        "wave3-trades-opening-validation.json",
      ),
      wave1Name: "wave1-trades-manufacturing",
    },
  ],
  wave11: {
    name: "wave11-43north",
    path: join(repoRoot, "gtm", "jobs-research", "wave11-43north.json"),
  },
  seedJsonPath: join(repoRoot, "gtm", "jobs-seed.json"),
  seedTsPath: join(appRoot, "src", "data", "buffalo-jobs.ts"),
};

const OPPORTUNITY_KINDS = [
  "job",
  "internship",
  "apprenticeship",
  "civil-service-job",
  "civil-service-exam",
  "training",
  "contract",
  "temporary",
];
const SECTORS = [
  "education",
  "healthcare",
  "public-service",
  "arts-culture",
  "nonprofit-community",
  "finance-insurance",
  "professional-services",
  "technology",
  "manufacturing",
  "construction-trades",
  "energy-utilities",
  "logistics-transportation",
  "retail-hospitality-food",
  "media",
  "training-apprenticeship",
  "multi-sector-board",
];
const SOURCE_TIERS = [
  "canonical-employer",
  "official-public",
  "official-program",
  "staffing-agency",
  "local-board",
  "secondary",
];
const APPROVED_IMAGE_RECOMMENDATIONS = new Set([
  "usable-contextually",
  "logo-only",
]);
const IMAGE_RECOMMENDATIONS = new Set([
  "usable-contextually",
  "logo-only",
  "needs-review",
  "reject",
]);
const ATS_SYSTEM_PATTERN =
  /\b(?:Lever|Greenhouse|Paylocity|Workday|SuccessFactors|iCIMS|ApplicantStack|DATIS)\b/i;
const ATS_HOST_PATTERN =
  /(?:^|\.)(?:lever\.co|greenhouse\.io|paylocity\.com|myworkdayjobs\.com|successfactors\.com|icims\.com|applicantstack\.com|datis\.com)$/i;
const BOARD_RELATIONSHIP_PATTERN =
  /\b(?:job board|board header|direct publisher is the job board|third[- ]party board)\b/i;
const CAREERS_PATH_PATTERN =
  /\/(?:careers?|employment|job(?:s|[-_ ]openings?)?|hiring|recruit(?:ing|ment)?|human[-_]resources|work[-_]with[-_]us|join[-_]our[-_]team|open)(?:\/|$)/i;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SOURCE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const fail = (message) => {
  throw new Error(message);
};

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const readJson = (path) => {
  if (!existsSync(path)) {
    fail(
      "Missing required research input: " +
        path +
        ". Wait for the complete opening-validation set before generating the seed.",
    );
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(
      "Could not parse JSON input " +
        path +
        ": " +
        (error instanceof Error ? error.message : String(error)),
    );
  }
};

const requireString = (value, label) => {
  if (typeof value !== "string" || value.trim() === "") {
    fail(label + " must be a non-empty string");
  }
  return value.trim();
};

const optionalString = (value, label) => {
  if (value === null || value === undefined || value === "") return null;
  return requireString(value, label);
};

const requireHttpsUrl = (value, label) => {
  const raw = requireString(value, label);
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    fail(label + " is not a valid URL: " + raw);
  }
  if (parsed.protocol !== "https:") {
    fail(label + " must use HTTPS: " + raw);
  }
  return raw;
};

const optionalHttpsUrl = (value, label) => {
  if (value === null || value === undefined || value === "") return null;
  return requireHttpsUrl(value, label);
};

const arrayOrEmpty = (value, label) => {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(label + " must be an array");
  return value;
};

const assertUnique = (values, label) => {
  const seen = new Set();
  for (const value of values) {
    if (seen.has(value)) fail("Duplicate " + label + ": " + value);
    seen.add(value);
  }
};

const normalizeUrl = (value) => {
  const parsed = new URL(value);
  parsed.hash = "";
  return parsed.toString().replace(/\/$/, "");
};

const isLikelyDetailUrl = (value) => {
  if (typeof value !== "string" || !/^https:\/\//i.test(value)) return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  const path = parsed.pathname;
  const search = parsed.search;
  return (
    /\/(?:job-detail|jobposting|job-posting)(?:\/|$)/i.test(path) ||
    /\/(?:recruiting\/)?jobs\/details?\/[^/]+/i.test(path) ||
    /\/postings\/\d+/i.test(path) ||
    /\/show_accountment\/\d+/i.test(path) ||
    /\/vacancydetailsview\.cfm$/i.test(path) ||
    /\/job\/[^/]+(?:\/[^/]+)+/i.test(path) ||
    /\/jobs\/\d+\/[^/]+/i.test(path) ||
    /\/careers\/[^/?]+(?:\/|$)/i.test(path) ||
    /\/job-seekers\/job-openings\/job-detail/i.test(path) ||
    /\/onlineapp\/jobpostings\/view\.asp/i.test(path) ||
    (/[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(path) &&
      /(?:^|\.)lever\.co$/i.test(parsed.hostname)) ||
    /[?&](?:jid|jobid|job_id|applitrackjobid|opportunityid|reqid|opp_num)=/i.test(
      search,
    )
  );
};

const normalizeText = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

const normalizeEmployer = (value) =>
  normalizeText(value)
    .replace(
      /\b(incorporated|corporation|company|limited|llc|inc|corp|ltd|lp|llp)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();

const slug = (value) =>
  normalizeText(value)
    .replace(/\b(the|of|and)\b/g, " ")
    .trim()
    .replace(/\s+/g, "-");

const pad = (value) => String(value).padStart(2, "0");

const firstPresent = (...values) => {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return null;
};

const toSnake = (value) =>
  typeof value === "string" ? value.replace(/-/g, "_") : value;

const toFixedKind = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.replace(/_/g, "-");
  return OPPORTUNITY_KINDS.includes(normalized) ? normalized : null;
};

const stableHash = (value) => createHash("sha256").update(value).digest("hex");

const sourceOpenings = (source) =>
  arrayOrEmpty(
    source.representativeOpenings ?? source.representativeActiveOpenings ?? [],
    "representative openings for " + source.organization,
  );

const sourceArray = (value, label) => {
  const sources = Array.isArray(value) ? value : value?.sources;
  if (!Array.isArray(sources)) {
    fail(label + " must be an array or an object with a sources array");
  }
  return sources;
};

const registry = readJson(INPUTS.registryPath);
const taxonomy = readJson(INPUTS.taxonomyPath);
const imageAudit = readJson(INPUTS.imageAuditPath);
const dedupAudit = readJson(INPUTS.dedupPath);

if (!isRecord(registry) || !Array.isArray(registry.sources)) {
  fail("Canonical source registry must contain a sources array");
}
if (!isRecord(registry.metadata)) {
  fail("Canonical source registry must contain metadata");
}
if (!isRecord(taxonomy) || !Array.isArray(taxonomy.mappings)) {
  fail("Source taxonomy must contain a mappings array");
}
if (!isRecord(taxonomy.metadata)) {
  fail("Source taxonomy must contain metadata");
}
if (!isRecord(imageAudit) || !Array.isArray(imageAudit.candidates)) {
  fail("Image audit must contain a candidates array");
}
if (!isRecord(dedupAudit) || !Array.isArray(dedupAudit.duplicateClusters)) {
  fail("Opening dedup audit must contain duplicateClusters");
}

const registryVerifiedAt = requireString(
  registry.metadata.verifiedAt,
  "registry metadata.verifiedAt",
);
if (!ISO_DATE_PATTERN.test(registryVerifiedAt)) {
  fail("Registry metadata.verifiedAt must be YYYY-MM-DD");
}
const taxonomyVersion = requireString(
  taxonomy.metadata.taxonomyVersion,
  "taxonomy metadata.taxonomyVersion",
);
const registrySources = registry.sources;
const registryIds = registrySources.map((source) =>
  requireString(source.id, "canonical source.id"),
);
assertUnique(registryIds, "canonical source id");
if (registryIds.some((id) => !SOURCE_ID_PATTERN.test(id))) {
  fail("Every canonical source id must be a lowercase stable slug");
}
if (registrySources.some((source) => !isRecord(source))) {
  fail("Every canonical source must be an object");
}

const sourceById = new Map(
  registrySources.map((source) => [source.id, source]),
);
const sourceByUrl = new Map();
for (const source of registrySources) {
  requireHttpsUrl(
    source.sourceUrl,
    "canonical source " + source.id + " sourceUrl",
  );
  requireString(
    source.organization,
    "canonical source " + source.id + " organization",
  );
  requireString(
    source.sourceType,
    "canonical source " + source.id + " sourceType",
  );
  requireString(source.platform, "canonical source " + source.id + " platform");
  requireString(
    source.verifiedAt,
    "canonical source " + source.id + " verifiedAt",
  );
  requireHttpsUrl(
    source.sourceUrl,
    "canonical source " + source.id + " sourceUrl",
  );
  const aliases = [
    source.sourceUrl,
    ...arrayOrEmpty(source.mergedSourceUrls, "merged source URLs"),
  ];
  for (const alias of aliases) {
    const normalized = normalizeUrl(requireHttpsUrl(alias, "source URL alias"));
    const existing = sourceByUrl.get(normalized);
    if (existing && existing !== source.id) {
      fail(
        "Source URL alias maps to multiple canonical sources: " +
          normalized +
          " (" +
          existing +
          ", " +
          source.id +
          ")",
      );
    }
    sourceByUrl.set(normalized, source.id);
  }
  if (!SOURCE_TIERS.includes(source.sourceTier)) {
    fail(
      "Unknown canonical source tier for " +
        source.id +
        ": " +
        source.sourceTier,
    );
  }
}

const taxonomyById = new Map();
for (const mapping of taxonomy.mappings) {
  if (!isRecord(mapping)) fail("Every taxonomy mapping must be an object");
  const sourceId = requireString(mapping.sourceId, "taxonomy mapping sourceId");
  if (taxonomyById.has(sourceId))
    fail("Duplicate taxonomy sourceId: " + sourceId);
  const source = sourceById.get(sourceId);
  if (!source) fail("Taxonomy references unknown source: " + sourceId);
  if (mapping.organization !== source.organization) {
    fail("Taxonomy organization mismatch for " + sourceId);
  }
  if (mapping.sourceTier !== source.sourceTier) {
    fail("Taxonomy sourceTier mismatch for " + sourceId);
  }
  const sectors = arrayOrEmpty(
    mapping.sectors,
    "taxonomy sectors for " + sourceId,
  );
  const kinds = arrayOrEmpty(
    mapping.defaultOpportunityKinds,
    "taxonomy opportunity kinds for " + sourceId,
  );
  if (!sectors.length || sectors.some((sector) => !SECTORS.includes(sector))) {
    fail("Taxonomy has invalid sectors for " + sourceId);
  }
  if (
    !kinds.length ||
    kinds.some((kind) => !OPPORTUNITY_KINDS.includes(kind))
  ) {
    fail("Taxonomy has invalid opportunity kinds for " + sourceId);
  }
  if (!SOURCE_TIERS.includes(mapping.sourceTier)) {
    fail("Taxonomy has invalid source tier for " + sourceId);
  }
  taxonomyById.set(sourceId, mapping);
}
for (const sourceId of registryIds) {
  if (!taxonomyById.has(sourceId)) {
    fail("Taxonomy is missing canonical source: " + sourceId);
  }
}

const wave11Overlay = readJson(INPUTS.wave11.path);
if (!isRecord(wave11Overlay)) {
  fail("43North validation overlay must be an object");
}
const wave11Openings = arrayOrEmpty(
  wave11Overlay.representativeCurrentOpenings,
  "wave11-43north representativeCurrentOpenings",
);
if (wave11Openings.length !== 10) {
  fail(
    "wave11-43north must contain exactly 10 representativeCurrentOpenings; found " +
      wave11Openings.length,
  );
}
const wave11BoardName = requireString(
  wave11Overlay.organization,
  "wave11-43north organization",
);
const wave11BoardUrl = requireHttpsUrl(
  wave11Overlay.sourceUrl,
  "wave11-43north sourceUrl",
);
const wave11BoardHomeUrl = requireHttpsUrl(
  wave11Overlay.officialHomeUrl,
  "wave11-43north officialHomeUrl",
);
const wave11VerifiedAt = requireString(
  wave11Overlay.verifiedAt,
  "wave11-43north verifiedAt",
);
if (!ISO_DATE_PATTERN.test(wave11VerifiedAt)) {
  fail("wave11-43north verifiedAt must be YYYY-MM-DD");
}
if (wave11BoardName.toLowerCase() !== "43north") {
  fail("wave11-43north organization must be 43North");
}
const wave11SyntheticSourceIds = new Set();
const wave11Mapping = {
  sectors: ["multi-sector-board"],
  defaultOpportunityKinds: ["job"],
  sourceTier: "local-board",
};

const formatWave11BoardPay = (pay) => {
  if (!isRecord(pay)) return null;
  const min = typeof pay.minValue === "number" ? pay.minValue : null;
  const max = typeof pay.maxValue === "number" ? pay.maxValue : null;
  const currency =
    optionalString(pay.currency, "wave11 board pay currency") ?? "USD";
  const period = optionalString(pay.period, "wave11 board pay period");
  if (min === null && max === null) return null;
  const range =
    min !== null && max !== null ? min + "-" + max : String(min ?? max);
  return range + " " + currency + (period ? "/" + period : "");
};

const auditByImageUrl = new Map();
const auditCandidates = imageAudit.candidates;
for (const candidate of auditCandidates) {
  if (!isRecord(candidate))
    fail("Every image audit candidate must be an object");
  const imageUrl = requireHttpsUrl(candidate.imageUrl, "image audit imageUrl");
  const imageSourceUrl = requireHttpsUrl(
    candidate.imageSourceUrl,
    "image audit imageSourceUrl",
  );
  if (!IMAGE_RECOMMENDATIONS.has(candidate.recommendation)) {
    fail(
      "Unknown image recommendation for " +
        imageUrl +
        ": " +
        candidate.recommendation,
    );
  }
  const normalizedImageUrl = normalizeUrl(imageUrl);
  const existing = auditByImageUrl.get(normalizedImageUrl);
  if (existing && existing.recommendation !== candidate.recommendation) {
    fail("Conflicting image recommendations for " + imageUrl);
  }
  if (existing) continue;
  auditByImageUrl.set(normalizedImageUrl, {
    ...candidate,
    imageUrl,
    imageSourceUrl,
  });
  if (APPROVED_IMAGE_RECOMMENDATIONS.has(candidate.recommendation)) {
    if (candidate.httpStatus !== 200) {
      fail("Approved image must have HTTP 200: " + imageUrl);
    }
    requireHttpsUrl(candidate.finalUrl, "approved image finalUrl");
  }
}

const urlHost = (value, label) => {
  const parsed = new URL(requireHttpsUrl(value, label));
  return parsed.hostname.toLowerCase();
};

const imageSourceLooksCareersLike = (value) => {
  const parsed = new URL(requireHttpsUrl(value, "image audit imageSourceUrl"));
  return CAREERS_PATH_PATTERN.test(parsed.pathname);
};

const isRealAtsImage = (candidate) => {
  const relationship = requireString(
    candidate.directPublisherRelationship,
    "image audit directPublisherRelationship",
  );
  const namedSystem =
    ATS_SYSTEM_PATTERN.test(relationship) ||
    ATS_HOST_PATTERN.test(
      urlHost(candidate.imageUrl, "image audit imageUrl"),
    ) ||
    ATS_HOST_PATTERN.test(
      urlHost(candidate.imageSourceUrl, "image audit imageSourceUrl"),
    );
  const relationshipSupportsAts =
    /\b(?:ATS|board\/ATS|endpoint|official listing|employer logo|careers CDN)\b/i.test(
      relationship,
    );
  return namedSystem && relationshipSupportsAts;
};

const imageProvenanceFor = (candidate) => {
  const relationship = requireString(
    candidate.directPublisherRelationship,
    "image audit directPublisherRelationship",
  );
  if (BOARD_RELATIONSHIP_PATTERN.test(relationship)) {
    return "source_page";
  }
  if (isRealAtsImage(candidate)) {
    return "official_ats";
  }
  const firstPartyEmployerRelationship =
    /\bfirst-party\b.*\b(?:favicon|website|organization|station|museum|district|university|agency|staffing|firm|hospital|social|brand|logo)\b/i.test(
      relationship,
    ) &&
    !/\b(?:careers?|employment|ATS|listing|endpoint)\b/i.test(relationship);
  if (firstPartyEmployerRelationship) {
    return "employer";
  }
  if (imageSourceLooksCareersLike(candidate.imageSourceUrl)) {
    return "official_careers_page";
  }
  return "source_page";
};

const approvedImageFor = (source) => {
  const raw = source.imageCandidate;
  if (!raw || !raw.url) return null;
  const exact = auditByImageUrl.get(
    normalizeUrl(requireHttpsUrl(raw.url, "source image URL")),
  );
  if (exact && APPROVED_IMAGE_RECOMMENDATIONS.has(exact.recommendation)) {
    return exact;
  }
  const sourceUrl = raw.sourceUrl
    ? normalizeUrl(requireHttpsUrl(raw.sourceUrl, "source image sourceUrl"))
    : null;
  const organization = normalizeEmployer(source.organization);
  const contextual = auditCandidates
    .filter((candidate) => {
      if (!APPROVED_IMAGE_RECOMMENDATIONS.has(candidate.recommendation))
        return false;
      if (normalizeEmployer(candidate.organization) !== organization)
        return false;
      return (
        sourceUrl === null ||
        normalizeUrl(candidate.imageSourceUrl) === sourceUrl
      );
    })
    .sort((left, right) => {
      const rank = (recommendation) =>
        recommendation === "usable-contextually" ? 0 : 1;
      return (
        rank(left.recommendation) - rank(right.recommendation) ||
        left.imageUrl.localeCompare(right.imageUrl)
      );
    });
  return contextual[0] ?? null;
};

const toImageReference = (candidate) => {
  if (!candidate) return null;
  const directPublisherRelationship = requireString(
    candidate.directPublisherRelationship,
    "approved image directPublisherRelationship",
  );
  const likelyKind = requireString(
    candidate.likelyKind,
    "approved image likelyKind",
  );
  return {
    url: candidate.imageUrl,
    sourceUrl: candidate.imageSourceUrl,
    provenance: imageProvenanceFor(candidate),
    reviewState: "reviewed",
    directPublisherRelationship,
    likelyKind,
    imageAuditRecommendation: candidate.recommendation,
  };
};

const specsByName = new Map();
const sourceRecordsByWave1Name = new Map();
for (const spec of INPUTS.wave1) {
  const wave1Value = readJson(spec.path);
  const rawSources = sourceArray(wave1Value, spec.name);
  const records = rawSources.map((source, index) => {
    if (!isRecord(source))
      fail(spec.name + " source " + (index + 1) + " must be an object");
    const aliases = [
      spec.prefix + "-" + pad(index + 1),
      spec.prefix + "-" + String(index + 1),
      "wave1-" + pad(index + 1) + "-" + slug(source.organization),
      "wave1-" + String(index + 1) + "-" + slug(source.organization),
    ];
    if (spec.name === "wave1-education-nonprofit") {
      aliases.push("wave1-education-" + pad(index + 1));
      aliases.push("wave1-education-" + String(index + 1));
    }
    if (spec.name === "wave1-private-services") {
      aliases.push("wave1-private-services-" + pad(index + 1));
      aliases.push("wave1-private-services-" + String(index + 1));
    }
    if (spec.name === "wave1-public-sector") {
      aliases.push("wave1-public-sector-" + pad(index + 1));
      aliases.push("wave1-public-sector-" + String(index + 1));
    }
    if (spec.name === "wave1-trades-manufacturing") {
      aliases.push("wave1-" + pad(index + 1) + "-" + slug(source.organization));
      aliases.push(
        "wave1-" + String(index + 1) + "-" + slug(source.organization),
      );
    }
    return {
      ...source,
      __wave1Name: spec.name,
      __wave1Index: index + 1,
      __aliases: new Set(aliases),
    };
  });
  specsByName.set(spec.name, spec);
  sourceRecordsByWave1Name.set(spec.name, records);
}

const findWave1Source = (spec, validationRecord) => {
  const records = sourceRecordsByWave1Name.get(spec.name);
  if (!records) fail("No wave1 records for " + spec.name);
  const sourceId = optionalString(
    validationRecord.sourceId,
    "validation sourceId",
  );
  if (sourceId) {
    const aliasMatches = records.filter((source) =>
      source.__aliases.has(sourceId),
    );
    if (aliasMatches.length === 1) return aliasMatches[0];
  }
  const sourceRecordIndex = validationRecord.sourceRecordIndex;
  if (
    Number.isInteger(sourceRecordIndex) &&
    sourceRecordIndex >= 1 &&
    sourceRecordIndex <= records.length
  ) {
    return records[sourceRecordIndex - 1];
  }
  if (sourceId) {
    const numberedTradeId = sourceId.match(/^wave1-(\d{2})-/);
    if (numberedTradeId) {
      const index = Number(numberedTradeId[1]);
      if (index >= 1 && index <= records.length) return records[index - 1];
    }
  }
  const validationSourceUrl =
    optionalString(validationRecord.sourceUrl, "validation sourceUrl") ??
    optionalString(
      validationRecord.canonicalSourceUrl,
      "validation canonicalSourceUrl",
    );
  if (validationSourceUrl) {
    const exact = records.filter((source) => {
      const raw = optionalString(source.sourceUrl, "wave1 sourceUrl");
      return raw && normalizeUrl(raw) === normalizeUrl(validationSourceUrl);
    });
    if (exact.length === 1) return exact[0];
  }
  const organization = optionalString(
    validationRecord.organization,
    "validation organization",
  );
  if (organization) {
    const validationEmployer = normalizeEmployer(organization);
    const byOrganization = records.filter((source) => {
      const sourceEmployer = normalizeEmployer(source.organization);
      return (
        sourceEmployer === validationEmployer ||
        (validationEmployer.length >= 5 &&
          sourceEmployer.includes(validationEmployer)) ||
        (sourceEmployer.length >= 5 &&
          validationEmployer.includes(sourceEmployer))
      );
    });
    if (byOrganization.length === 1) return byOrganization[0];
  }
  fail(
    "Could not reconcile validation record to wave1 source in " +
      spec.name +
      ": " +
      JSON.stringify({
        sourceId: validationRecord.sourceId ?? null,
        sourceRecordIndex: validationRecord.sourceRecordIndex ?? null,
        organization: validationRecord.organization ?? null,
        sourceUrl: validationRecord.sourceUrl ?? null,
      }),
  );
};

const findCanonicalSource = (wave1Source, validationRecord) => {
  const idHint = optionalString(
    validationRecord.sourceId,
    "validation sourceId",
  );
  if (idHint && sourceById.has(idHint)) return sourceById.get(idHint);

  const urls = [
    optionalString(wave1Source.sourceUrl, "wave1 sourceUrl"),
    optionalString(validationRecord.sourceUrl, "validation sourceUrl"),
  ].filter(Boolean);
  for (const url of urls) {
    const sourceId = sourceByUrl.get(normalizeUrl(url));
    if (sourceId) return sourceById.get(sourceId);
  }

  const organization = normalizeEmployer(
    validationRecord.organization ?? wave1Source.organization,
  );
  const candidates = registrySources.filter(
    (source) => normalizeEmployer(source.organization) === organization,
  );
  if (candidates.length === 1) return candidates[0];
  fail(
    "Could not reconcile wave1 source to canonical registry: " +
      JSON.stringify({
        wave1Organization: wave1Source.organization,
        wave1SourceUrl: wave1Source.sourceUrl ?? null,
        validationOrganization: validationRecord.organization ?? null,
        validationSourceId: validationRecord.sourceId ?? null,
        candidates: candidates.map((source) => source.id),
      }),
  );
};

const findRawOpening = (wave1Source, validationRecord) => {
  const openings = sourceOpenings(wave1Source);
  const urls = [
    optionalString(validationRecord.url, "validation opening url"),
    optionalString(
      validationRecord.canonicalApplicationUrl,
      "validation canonicalApplicationUrl",
    ),
  ].filter(Boolean);
  for (const url of urls) {
    const matches = openings.filter(
      (opening) =>
        optionalString(opening.url, "wave1 opening URL") &&
        normalizeUrl(opening.url) === normalizeUrl(url),
    );
    if (matches.length === 1) return matches[0];
  }
  const titleHints = [
    validationRecord.wave1Title,
    validationRecord.title,
    validationRecord.current?.title,
  ]
    .filter((value) => typeof value === "string" && value.trim())
    .map(normalizeText);
  for (const titleHint of titleHints) {
    const matches = openings.filter(
      (opening) => normalizeText(opening.title) === titleHint,
    );
    if (matches.length === 1) return matches[0];
  }
  return null;
};

const validationEvidence = (record) => {
  const evidence = [
    record.sourceResult?.result,
    record.http?.result,
    record.httpResult?.result,
    record.evidence,
    record.current?.evidence,
  ]
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => value.trim());
  if (Array.isArray(record.mismatches)) {
    evidence.push(
      ...record.mismatches.filter(
        (value) => typeof value === "string" && value.trim(),
      ),
    );
  }
  return [...new Set(evidence)].join(" | ") || "Validated activeAtSource=true";
};

const kindFor = (record, title, mapping) => {
  const direct = toFixedKind(record.opportunityKind);
  if (direct) return direct;
  const defaults = mapping.defaultOpportunityKinds;
  const titleText = normalizeText(title);
  const inferred = [
    ["internship", /\bintern|student placement|summer intern/],
    ["apprenticeship", /\bapprentice|apprenticeship|pre apprenticeship/],
    ["training", /\btraining|certification|course|program\b/],
    ["contract", /\bcontract\b/],
    ["temporary", /\btemporary|substitute|seasonal|temp to hire/],
    ["civil-service-exam", /\bexam|examination|eligible list/],
    ["civil-service-job", /\bcivil service|civil-service|ny helps/],
  ];
  for (const [kind, pattern] of inferred) {
    if (pattern.test(titleText) && defaults.includes(kind)) {
      return kind;
    }
  }
  return defaults.includes("job") ? "job" : defaults[0];
};

const kindRank = new Map(OPPORTUNITY_KINDS.map((kind, index) => [kind, index]));

const stableExternalId = (url, title, sourceId) => {
  const parsed = new URL(url);
  const queryIdKeys = [
    "JID",
    "id",
    "req",
    "reqId",
    "opportunityId",
    "opp_num",
    "jobid",
    "jobId",
  ];
  for (const key of queryIdKeys) {
    const value = parsed.searchParams.get(key);
    if (value && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value)) {
      return "ats:" + key.toLowerCase() + ":" + value;
    }
  }
  const path = parsed.pathname;
  const patterns = [
    /\/vacancyDetailsView\.cfm$/i,
    /\/postings\/(\d+)(?:\/|$)/i,
    /\/jobs\/(\d+)(?:\/|$)/i,
    /\/job\/(\d+)(?:\/|$)/i,
    /\/job-detail\/(\d+)(?:\/|$)/i,
    /\/recruiting\/jobs\/details\/(\d+)(?:\/|$)/i,
    /\/job\.aspx$/i,
    /\/show_accountment\/(\d+)(?:\/|$)/i,
  ];
  if (/\/vacancyDetailsView\.cfm$/i.test(path)) {
    const id = parsed.searchParams.get("id");
    if (id && /^\d+$/.test(id)) return "ats:vacancy:" + id;
  }
  for (const pattern of patterns) {
    const match = path.match(pattern);
    if (match?.[1]) return "ats:path:" + match[1];
  }
  const lastSegment = path.split("/").filter(Boolean).at(-1) ?? "";
  const uuidMatch = lastSegment.match(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  );
  if (uuidMatch?.[0] && /(?:^|\.)lever\.co$/i.test(parsed.hostname)) {
    return "ats:token:" + uuidMatch[0].toLowerCase();
  }
  const workdayMatch = lastSegment.match(
    /(?:^|_)([A-Z]{0,4}-?\d[A-Za-z0-9-]*)$/,
  );
  if (workdayMatch?.[1]) return "ats:requisition:" + workdayMatch[1];
  const tokenMatch = lastSegment.match(/^([A-Za-z0-9]{8,})$/);
  if (
    tokenMatch?.[1] &&
    /applicantstack|lever|greenhouse|icims/i.test(parsed.hostname)
  ) {
    return "ats:token:" + tokenMatch[1];
  }
  return (
    "url-sha256:" +
    stableHash(normalizeUrl(url) + "|" + normalizeText(title) + "|" + sourceId)
  );
};

const highClusters = dedupAudit.duplicateClusters.filter(
  (cluster) => cluster.confidence === "high",
);
const highClusterByUrl = new Map();
for (const cluster of highClusters) {
  const canonicalOpeningUrl = requireHttpsUrl(
    cluster.canonicalOpeningUrl,
    "dedup canonicalOpeningUrl " + cluster.clusterId,
  );
  const canonicalSourceUrl = optionalHttpsUrl(
    cluster.canonicalSourceUrl,
    "dedup canonicalSourceUrl " + cluster.clusterId,
  );
  const members = arrayOrEmpty(
    cluster.members,
    "dedup members " + cluster.clusterId,
  );
  if (!members.length)
    fail("Dedup cluster has no members: " + cluster.clusterId);
  for (const member of members) {
    const memberUrl = requireHttpsUrl(
      member.url,
      "dedup member URL " + cluster.clusterId,
    );
    const key = normalizeUrl(memberUrl);
    const existing = highClusterByUrl.get(key);
    if (existing && existing.clusterId !== cluster.clusterId) {
      fail(
        "Opening URL appears in multiple high-confidence dedup clusters: " +
          key,
      );
    }
    highClusterByUrl.set(key, {
      clusterId: cluster.clusterId,
      normalizedEmployer: cluster.normalizedEmployer ?? null,
      canonicalOpeningUrl,
      canonicalSourceUrl,
    });
  }
}

const excluded = {
  inactive: 0,
  uncertain: 0,
  invalidStatus: 0,
  boardOnlyUnattributed: 0,
  staffingClientUnattributed: 0,
};
const candidateRecords = [];

for (const validationSpec of INPUTS.validations) {
  const validation = readJson(validationSpec.path);
  const openings = arrayOrEmpty(
    validation.openings,
    validationSpec.name + " openings",
  );
  const wave1Spec = specsByName.get(validationSpec.wave1Name);
  if (!wave1Spec) fail("Missing wave1 spec for " + validationSpec.name);
  for (const [openingIndex, record] of openings.entries()) {
    if (!isRecord(record)) {
      fail(
        validationSpec.name +
          " record " +
          (openingIndex + 1) +
          " must be an object",
      );
    }
    const active =
      record.activeAtSource === true || record.activeAtSource === "true";
    if (!active) {
      if (
        record.activeAtSource === false ||
        record.activeAtSource === "false"
      ) {
        excluded.inactive += 1;
      } else if (record.activeAtSource === "uncertain") {
        excluded.uncertain += 1;
      } else {
        excluded.invalidStatus += 1;
      }
      continue;
    }

    const wave1Source = findWave1Source(wave1Spec, record);
    const canonicalSource = findCanonicalSource(wave1Source, record);
    const mapping = taxonomyById.get(canonicalSource.id);
    const rawOpening = findRawOpening(wave1Source, record);
    const openingUrlCandidates = [
      record.url,
      record.canonicalApplicationUrl,
      rawOpening?.url,
    ].filter(
      (value) => typeof value === "string" && /^https:\/\//i.test(value),
    );
    const openingUrlCandidate =
      openingUrlCandidates.find(isLikelyDetailUrl) ?? openingUrlCandidates[0];
    const openingUrl = requireHttpsUrl(
      openingUrlCandidate,
      validationSpec.name + " active opening URL",
    );
    const rawApplicationUrl = firstPresent(
      record.canonicalApplicationUrl,
      openingUrl,
    );
    const applicationUrl =
      typeof rawApplicationUrl === "string" &&
      /^https:\/\//i.test(rawApplicationUrl)
        ? requireHttpsUrl(
            rawApplicationUrl,
            validationSpec.name + " application URL",
          )
        : openingUrl;
    const sourceTier = mapping.sourceTier;
    const title = requireString(
      firstPresent(
        record.current?.title,
        record.title,
        record.wave1Title,
        rawOpening?.title,
      ),
      validationSpec.name + " active opening title",
    );
    const boardText = normalizeText(
      [
        canonicalSource.organization,
        record.organization,
        title,
        rawOpening?.title,
      ].join(" "),
    );
    const boardOnly =
      sourceTier === "local-board" &&
      /\bjobs board\b|\bemployer varies\b|\bemployer agnostic\b|\blocal job search listings\b/.test(
        boardText,
      );
    if (boardOnly) {
      excluded.boardOnlyUnattributed += 1;
      continue;
    }
    const clientAttribution = record.staffingAgencyClientAttributionExplicit;
    if (sourceTier === "staffing-agency" && clientAttribution !== true) {
      excluded.staffingClientUnattributed += 1;
      continue;
    }

    const current = isRecord(record.current) ? record.current : {};
    const raw = rawOpening ?? {};
    const original = {
      title: optionalString(
        firstPresent(raw.title, record.wave1Title, record.title),
        validationSpec.name + " original title",
      ),
      pay: optionalString(raw.pay, validationSpec.name + " original pay"),
      location: optionalString(
        raw.location,
        validationSpec.name + " original location",
      ),
      deadline: optionalString(
        raw.deadline,
        validationSpec.name + " original deadline",
      ),
      url: optionalHttpsUrl(raw.url, validationSpec.name + " original URL"),
    };
    const currentPay = optionalString(
      firstPresent(current.pay, record.pay, raw.pay),
      validationSpec.name + " current pay",
    );
    const currentLocation = optionalString(
      firstPresent(current.location, record.location, raw.location),
      validationSpec.name + " current location",
    );
    const currentDeadline = optionalString(
      firstPresent(current.deadline, record.deadline, raw.deadline),
      validationSpec.name + " current deadline",
    );
    const checkedAt = requireString(
      record.checkedAt ?? validation.checkedAt ?? validation.verifiedAt,
      validationSpec.name + " checkedAt",
    );
    if (!ISO_DATE_PATTERN.test(checkedAt)) {
      fail(validationSpec.name + " checkedAt must be YYYY-MM-DD");
    }
    const sourceUrl = requireHttpsUrl(
      canonicalSource.sourceUrl,
      "canonical source URL for " + canonicalSource.id,
    );
    const candidate = {
      candidateId:
        validationSpec.name +
        ":" +
        pad(openingIndex + 1) +
        ":" +
        canonicalSource.id,
      dataset: wave1Spec.name,
      validationFile: validationSpec.name,
      validationIndex: openingIndex + 1,
      validationRecord: record,
      wave1Source,
      canonicalSource,
      mapping,
      rawOpening: rawOpening ?? null,
      openingUrl,
      applicationUrl,
      checkedAt,
      title,
      pay: currentPay,
      location: currentLocation,
      deadline: currentDeadline,
      original,
      kind: kindFor(record, title, mapping),
      evidence: validationEvidence(record),
      sourceUrl,
      cluster: highClusterByUrl.get(normalizeUrl(openingUrl)) ?? null,
    };
    candidateRecords.push(candidate);
  }
}

// Wave 11 is a validation overlay rather than another wave1 source registry
// entry. The board is allowed to contribute only the ten explicitly validated
// representative records; each record keeps its portfolio-company employer
// while retaining 43North as the board attribution.
for (const [openingIndex, record] of wave11Openings.entries()) {
  if (!isRecord(record)) {
    fail("wave11-43north record " + (openingIndex + 1) + " must be an object");
  }
  const sourceEvidence = record.sourceEvidence;
  if (!isRecord(sourceEvidence)) {
    fail(
      "wave11-43north record " + (openingIndex + 1) + " lacks sourceEvidence",
    );
  }
  if (sourceEvidence.official43NorthApiHttpStatus !== 200) {
    fail(
      "wave11-43north record " +
        (openingIndex + 1) +
        " lacks an HTTP-200 board response",
    );
  }
  if (sourceEvidence.canonicalHttpStatus !== 200) {
    fail(
      "wave11-43north record " +
        (openingIndex + 1) +
        " lacks an explicitly HTTP-200 canonical application page",
    );
  }
  const portfolioEmployer = requireString(
    record.portfolioEmployer,
    "wave11-43north portfolioEmployer " + (openingIndex + 1),
  );
  if (
    normalizeEmployer(portfolioEmployer) === normalizeEmployer(wave11BoardName)
  ) {
    fail("wave11-43north employer must not be 43North");
  }
  const title = requireString(
    record.title,
    "wave11-43north title " + (openingIndex + 1),
  );
  const canonicalApplicationUrl = requireHttpsUrl(
    record.canonicalApplicationUrl,
    "wave11-43north canonicalApplicationUrl " + (openingIndex + 1),
  );
  const boardListingUrl = requireHttpsUrl(
    record.url,
    "wave11-43north listing URL " + (openingIndex + 1),
  );
  if (normalizeUrl(canonicalApplicationUrl) !== normalizeUrl(boardListingUrl)) {
    fail(
      "wave11-43north canonicalApplicationUrl must match the validated detail URL for record " +
        (openingIndex + 1),
    );
  }
  const sourceId = "43north-portfolio-" + slug(portfolioEmployer);
  const canonicalSource = {
    id: sourceId,
    sourceId,
    organization: portfolioEmployer,
    sourceUrl: wave11BoardUrl,
    url: wave11BoardUrl,
    sourceTier: "local-board",
    sourceType: requireString(
      wave11Overlay.sourceType,
      "wave11-43north sourceType",
    ),
    platform: requireString(wave11Overlay.platform, "wave11-43north platform"),
    geography: [
      requireString(wave11Overlay.geography, "wave11-43north geography"),
    ],
    verifiedAt: wave11VerifiedAt,
    careersUrl: wave11BoardUrl,
    imageCandidate: null,
  };
  wave11SyntheticSourceIds.add(sourceId);
  const canonicalPay = optionalString(
    record.pay,
    "wave11-43north canonical pay " + (openingIndex + 1),
  );
  const boardPay = isRecord(record.payFrom43NorthApi)
    ? { ...record.payFrom43NorthApi }
    : null;
  const boardPayText = formatWave11BoardPay(boardPay);
  const boardApplyUrl = optionalHttpsUrl(
    record.originalApplyUrl,
    "wave11-43north originalApplyUrl " + (openingIndex + 1),
  );
  const boardAttribution = {
    boardName: wave11BoardName,
    boardSourceTier: "local-board",
    boardSourceUrl: wave11BoardUrl,
    boardHomeUrl: wave11BoardHomeUrl,
    boardListingUrl,
    boardApplyUrl: boardApplyUrl ?? canonicalApplicationUrl,
    canonicalApplicationUrl,
    canonicalApplicationHttpStatus: sourceEvidence.canonicalHttpStatus,
    boardApiHttpStatus: sourceEvidence.official43NorthApiHttpStatus,
    portfolioEmployer,
    companySlug: optionalString(
      record.companySlug,
      "wave11-43north companySlug " + (openingIndex + 1),
    ),
    companyDomain: optionalString(
      record.companyDomain,
      "wave11-43north companyDomain " + (openingIndex + 1),
    ),
    boardLocations: arrayOrEmpty(
      record.locationsFromApi,
      "wave11-43north locationsFromApi " + (openingIndex + 1),
    ),
    logoCandidates: arrayOrEmpty(
      wave11Overlay.imageLogoCandidates,
      "wave11-43north imageLogoCandidates",
    ).map((candidate, candidateIndex) => ({
      kind: requireString(
        candidate.kind,
        "wave11-43north logo kind " + (candidateIndex + 1),
      ),
      imageUrl: requireHttpsUrl(
        candidate.imageUrl,
        "wave11-43north logo imageUrl " + (candidateIndex + 1),
      ),
      imageSourceUrl: requireHttpsUrl(
        candidate.imageSourceUrl,
        "wave11-43north logo imageSourceUrl " + (candidateIndex + 1),
      ),
      observedHttpStatus: candidate.observedHttpStatus ?? null,
    })),
  };
  const salaryEvidence = {
    provenance: "canonical-application-detail",
    canonicalText: canonicalPay,
    canonicalSourceUrl: canonicalApplicationUrl,
    canonicalHttpStatus: sourceEvidence.canonicalHttpStatus,
    boardText: boardPayText,
    boardPay,
    boardSourceUrl: wave11BoardUrl,
    evidence: optionalString(
      record.payEvidence,
      "wave11-43north payEvidence " + (openingIndex + 1),
    ),
  };
  const rawLocation = optionalString(
    record.location,
    "wave11-43north canonical location " + (openingIndex + 1),
  );
  const wave11Candidate = {
    candidateId:
      "wave11-43north:" +
      pad(openingIndex + 1) +
      ":" +
      requireString(record.jobId, "wave11-43north jobId " + (openingIndex + 1)),
    dataset: "wave11-43north",
    validationFile: "wave11-43north",
    validationIndex: openingIndex + 1,
    validationRecord: record,
    wave1Source: null,
    canonicalSource,
    mapping: wave11Mapping,
    rawOpening: {
      title,
      pay: boardPayText ?? canonicalPay,
      location: rawLocation,
      deadline: null,
      url: boardListingUrl,
    },
    openingUrl: canonicalApplicationUrl,
    applicationUrl: canonicalApplicationUrl,
    checkedAt: wave11VerifiedAt,
    title,
    pay: canonicalPay,
    location: rawLocation,
    deadline: null,
    original: {
      title,
      pay: boardPayText ?? canonicalPay,
      location: rawLocation,
      deadline: null,
      url: boardListingUrl,
    },
    kind: "job",
    evidence: [
      sourceEvidence.canonicalEvidence,
      sourceEvidence.activeEvidence,
      record.payEvidence,
    ]
      .filter((value) => typeof value === "string" && value.trim())
      .map((value) => value.trim())
      .join(" | "),
    sourceUrl: wave11BoardUrl,
    cluster: null,
    wave11: true,
    boardAttribution,
    salaryEvidence,
  };
  candidateRecords.push(wave11Candidate);
}

if (!candidateRecords.length)
  fail("No active validated job openings remained after exclusions");

const candidateEmployer = (candidate) =>
  normalizeEmployer(
    candidate.wave11
      ? candidate.validationRecord.portfolioEmployer
      : (candidate.validationRecord.organization ??
          candidate.canonicalSource.organization),
  );
const candidateTitle = (candidate) => normalizeText(candidate.title);
const candidateLocation = (candidate) => normalizeText(candidate.location);
const wave11DuplicateMatches = [];
for (const candidate of candidateRecords.filter((item) => item.wave11)) {
  const directCandidates = candidateRecords.filter((other) => {
    if (other.wave11) return false;
    if (normalizeUrl(other.openingUrl) === normalizeUrl(candidate.openingUrl)) {
      return true;
    }
    if (
      candidateEmployer(other) !== candidateEmployer(candidate) ||
      candidateTitle(other) !== candidateTitle(candidate)
    ) {
      return false;
    }
    const leftLocation = candidateLocation(candidate);
    const rightLocation = candidateLocation(other);
    return (
      !leftLocation ||
      !rightLocation ||
      leftLocation === rightLocation ||
      leftLocation.includes(rightLocation) ||
      rightLocation.includes(leftLocation)
    );
  });
  if (directCandidates.length !== 1) continue;
  const direct = directCandidates[0];
  candidate.mergeKey = direct.cluster
    ? "cluster:" + direct.cluster.clusterId
    : "record:" + direct.candidateId;
  candidate.directCanonicalCandidateId = direct.candidateId;
  wave11DuplicateMatches.push({ candidate, direct });
}

const mergeGroups = new Map();
for (const candidate of candidateRecords) {
  const key =
    candidate.mergeKey ??
    (candidate.cluster
      ? "cluster:" + candidate.cluster.clusterId
      : "record:" + candidate.candidateId);
  const existing = mergeGroups.get(key);
  if (existing) {
    existing.push(candidate);
  } else {
    mergeGroups.set(key, [candidate]);
  }
}

const countNonNull = (candidate) =>
  [
    candidate.title,
    candidate.pay,
    candidate.location,
    candidate.deadline,
  ].filter((value) => value !== null).length;

const choosePrimary = (members) => {
  const cluster = members[0].cluster;
  const canonicalSourceHint = cluster?.canonicalSourceUrl
    ? sourceByUrl.get(normalizeUrl(cluster.canonicalSourceUrl))
    : null;
  return [...members].sort((left, right) => {
    const leftScore =
      (left.wave11 ? 0 : 1000) +
      (canonicalSourceHint && left.canonicalSource.id === canonicalSourceHint
        ? 100
        : 0) +
      (left.cluster &&
      normalizeUrl(left.openingUrl) ===
        normalizeUrl(left.cluster.canonicalOpeningUrl)
        ? 30
        : 0) +
      countNonNull(left);
    const rightScore =
      (right.wave11 ? 0 : 1000) +
      (canonicalSourceHint && right.canonicalSource.id === canonicalSourceHint
        ? 100
        : 0) +
      (right.cluster &&
      normalizeUrl(right.openingUrl) ===
        normalizeUrl(right.cluster.canonicalOpeningUrl)
        ? 30
        : 0) +
      countNonNull(right);
    return (
      rightScore - leftScore ||
      left.canonicalSource.id.localeCompare(right.canonicalSource.id) ||
      left.validationFile.localeCompare(right.validationFile) ||
      left.validationIndex - right.validationIndex
    );
  })[0];
};

const uniqueInOrder = (values) => [...new Set(values)];

const jobs = [...mergeGroups.values()]
  .map((members) => {
    const primary = choosePrimary(members);
    const cluster = primary.cluster;
    const openingUrl = cluster?.canonicalOpeningUrl ?? primary.openingUrl;
    const externalId = stableExternalId(
      openingUrl,
      primary.title,
      primary.canonicalSource.id,
    );
    const source = primary.canonicalSource;
    const mapping = primary.mapping;
    const boardMember = members.find((member) => member.wave11) ?? null;
    const boardAttribution = boardMember?.boardAttribution ?? null;
    const salaryEvidence = boardMember?.salaryEvidence ?? null;
    const imageCandidate = approvedImageFor(source);
    const image = toImageReference(imageCandidate);
    const sourceSectors = uniqueInOrder(
      members.flatMap((member) => member.mapping.sectors),
    );
    const sourceKinds = uniqueInOrder(
      members
        .flatMap((member) => member.mapping.defaultOpportunityKinds)
        .concat(members.map((member) => member.kind)),
    ).sort((left, right) => kindRank.get(left) - kindRank.get(right));
    const sectors = sourceSectors.map(toSnake);
    const opportunityKinds = sourceKinds.map(toSnake);
    const sourceTier = mapping.sourceTier;
    const sourceObject = {
      sourceId: source.id,
      id: source.id,
      organization: source.organization,
      sourceUrl: source.sourceUrl,
      url: source.sourceUrl,
      sourceTier,
      sector: toSnake(mapping.sectors[0]),
      geography: arrayOrEmpty(source.geography, "source geography").join("; "),
      platform: source.platform,
      image,
      verifiedAt: source.verifiedAt,
      sourceType: source.sourceType,
      careersUrl: source.sourceUrl,
      ...(boardAttribution
        ? {
            boardName: boardAttribution.boardName,
            boardSourceUrl: boardAttribution.boardSourceUrl,
            boardListingUrl: boardAttribution.boardListingUrl,
          }
        : {}),
    };
    const provenance = [...members]
      .sort(
        (left, right) =>
          left.dataset.localeCompare(right.dataset) ||
          left.validationIndex - right.validationIndex,
      )
      .map((member) => ({
        dataset: member.dataset,
        validationFile: member.validationFile,
        sourceId: member.canonicalSource.id,
        sourceTier: member.mapping.sourceTier,
        organization:
          member.validationRecord.organization ??
          member.validationRecord.portfolioEmployer ??
          member.canonicalSource.organization,
        sourceUrl: member.canonicalSource.sourceUrl,
        openingUrl: member.openingUrl,
        applicationUrl: member.applicationUrl,
        title: member.title,
        pay: member.pay,
        location: member.location,
        deadline: member.deadline,
        checkedAt: member.checkedAt,
        ...(member.boardAttribution
          ? { boardAttribution: member.boardAttribution }
          : {}),
        ...(member.salaryEvidence
          ? { salaryEvidence: member.salaryEvidence }
          : {}),
      }));
    const checkedAt = [...members]
      .map((member) => member.checkedAt)
      .sort()
      .at(-1);
    const employer = cluster?.normalizedEmployer
      ? requireString(cluster.normalizedEmployer, "dedup normalizedEmployer")
      : source.organization;
    const title = primary.title;
    const job = {
      id: source.id + ":" + externalId,
      externalId,
      sourceId: source.id,
      sourceUrl: source.sourceUrl,
      sourceTier,
      source: sourceObject,
      title,
      employer,
      organization: employer,
      url: openingUrl,
      applicationUrl: cluster?.canonicalOpeningUrl ?? primary.applicationUrl,
      pay: primary.pay,
      location: primary.location,
      deadline: primary.deadline,
      opportunityKind: toSnake(primary.kind),
      opportunityKinds,
      sector: toSnake(mapping.sectors[0]),
      sectors,
      freshness: "current",
      image,
      activeAtSource: true,
      checkedAt,
      original: primary.original,
      validationEvidence: uniqueInOrder(
        members.map((member) => member.evidence),
      ).join(" | "),
      sourceProvenance: provenance,
      ...(boardAttribution ? { boardAttribution } : {}),
      ...(salaryEvidence ? { salaryEvidence } : {}),
    };
    if (members.length > 1) {
      job.relatedSourceIds = uniqueInOrder(
        members.map((member) => member.canonicalSource.id),
      );
      job.relatedOpeningUrls = uniqueInOrder(
        members.map((member) => member.openingUrl),
      );
    }
    return job;
  })
  .sort(
    (left, right) =>
      left.id.localeCompare(right.id) || left.title.localeCompare(right.title),
  );

const outputIds = jobs.map((job) => job.id);
assertUnique(outputIds, "generated job id");
for (const job of jobs) {
  if (job.activeAtSource !== true)
    fail("Generated job lacks active evidence: " + job.id);
  if (!SOURCE_ID_PATTERN.test(job.sourceId))
    fail("Generated job has invalid sourceId: " + job.id);
  if (
    !sourceById.has(job.sourceId) &&
    !wave11SyntheticSourceIds.has(job.sourceId)
  ) {
    fail("Generated job references unknown source: " + job.id);
  }
  requireHttpsUrl(job.url, "generated job URL " + job.id);
  requireHttpsUrl(job.applicationUrl, "generated application URL " + job.id);
  requireHttpsUrl(job.sourceUrl, "generated source URL " + job.id);
  requireString(job.title, "generated job title " + job.id);
  requireString(job.employer, "generated job employer " + job.id);
  if (!OPPORTUNITY_KINDS.map(toSnake).includes(job.opportunityKind)) {
    fail("Generated job has invalid opportunityKind: " + job.id);
  }
  if (!SECTORS.map(toSnake).includes(job.sector)) {
    fail("Generated job has invalid sector: " + job.id);
  }
  if (!SOURCE_TIERS.includes(job.sourceTier)) {
    fail("Generated job has invalid sourceTier: " + job.id);
  }
  if (job.boardAttribution) {
    if (job.boardAttribution.boardSourceTier !== "local-board") {
      fail("43North board attribution must use local-board tier: " + job.id);
    }
    if (
      normalizeEmployer(job.employer) === normalizeEmployer(wave11BoardName)
    ) {
      fail(
        "Generated job employer must be the portfolio company, not 43North: " +
          job.id,
      );
    }
    if (job.boardAttribution.canonicalApplicationHttpStatus !== 200) {
      fail(
        "43North board attribution lacks HTTP-200 canonical evidence: " +
          job.id,
      );
    }
  }
  if (!ISO_DATE_PATTERN.test(job.checkedAt)) {
    fail("Generated job checkedAt must be YYYY-MM-DD: " + job.id);
  }
  if (job.image) {
    const imageCandidate = auditByImageUrl.get(normalizeUrl(job.image.url));
    if (
      !imageCandidate ||
      !APPROVED_IMAGE_RECOMMENDATIONS.has(imageCandidate.recommendation)
    ) {
      fail("Generated job contains an unapproved image: " + job.id);
    }
    requireHttpsUrl(job.image.url, "generated job image URL " + job.id);
    requireHttpsUrl(
      job.image.sourceUrl,
      "generated job image source URL " + job.id,
    );
    if (job.image.reviewState !== "reviewed") {
      fail("Generated job image is not reviewed: " + job.id);
    }
    if (job.image.sourceUrl !== imageCandidate.imageSourceUrl) {
      fail("Generated job image source URL drifted from audit: " + job.id);
    }
    if (
      job.image.directPublisherRelationship !==
      imageCandidate.directPublisherRelationship
    ) {
      fail(
        "Generated job image publisher relationship drifted from audit: " +
          job.id,
      );
    }
    if (job.image.likelyKind !== imageCandidate.likelyKind) {
      fail("Generated job image kind drifted from audit: " + job.id);
    }
    if (job.image.imageAuditRecommendation !== imageCandidate.recommendation) {
      fail("Generated job image recommendation drifted from audit: " + job.id);
    }
    if (
      job.image.provenance === "official_ats" &&
      !isRealAtsImage(imageCandidate)
    ) {
      fail(
        "Generated job image has unjustified official_ats provenance: " +
          job.id,
      );
    }
  }
}

const imageProvenanceCounts = {};
const unjustifiedOfficialAtsJobs = [];
for (const job of jobs) {
  if (!job.image) continue;
  imageProvenanceCounts[job.image.provenance] =
    (imageProvenanceCounts[job.image.provenance] ?? 0) + 1;
  if (job.image.provenance !== "official_ats") continue;
  const imageCandidate = auditByImageUrl.get(normalizeUrl(job.image.url));
  if (!imageCandidate || !isRealAtsImage(imageCandidate)) {
    unjustifiedOfficialAtsJobs.push(job.id);
  }
}
if (unjustifiedOfficialAtsJobs.length) {
  fail(
    "Unjustified official_ats provenance count is " +
      unjustifiedOfficialAtsJobs.length +
      ": " +
      unjustifiedOfficialAtsJobs.join(", "),
  );
}
const imageProvenanceAudit = {
  counts: imageProvenanceCounts,
  unjustifiedOfficialAtsCount: unjustifiedOfficialAtsJobs.length,
};

const mergedDuplicateGroups = [...mergeGroups.values()].filter(
  (members) => members.length > 1,
);
const mergedDuplicateRecords = mergedDuplicateGroups.reduce(
  (total, members) => total + members.length - 1,
  0,
);

const checkedAt = jobs
  .map((job) => job.checkedAt)
  .sort()
  .at(-1);
const metadata = {
  schemaVersion: "wave11-jobs-seed",
  verifiedAt: checkedAt,
  taxonomyVersion,
  registrySource: "gtm/jobs-research/wave3-canonical-source-registry.json",
  taxonomySource: "gtm/jobs-research/wave5-source-taxonomy.json",
  imageAuditSource: "gtm/jobs-research/wave3-image-candidate-audit.json",
  dedupAuditSource: "gtm/jobs-research/wave4-opening-dedup-audit.json",
  wave1Files: INPUTS.wave1.map((spec) => spec.name + ".json"),
  validationFiles: [
    ...INPUTS.validations.map((spec) => spec.name + ".json"),
    INPUTS.wave11.name + ".json",
  ],
  candidateActiveValidationRecords: candidateRecords.length,
  wave11RepresentativeRecordsIngested: wave11Openings.length,
  wave11MergedDuplicates: wave11DuplicateMatches.length,
  excluded,
  highConfidenceMergedClusters: highClusters.length,
  mergedDuplicateGroups: mergedDuplicateGroups.length,
  mergedDuplicateRecords,
  outputJobCount: jobs.length,
  imageProvenanceAudit,
};
const output = {
  ...metadata,
  jobs,
};

mkdirSync(dirname(INPUTS.seedJsonPath), { recursive: true });
mkdirSync(dirname(INPUTS.seedTsPath), { recursive: true });
writeFileSync(INPUTS.seedJsonPath, JSON.stringify(output, null, 2) + "\n");

const tsBody =
  "// AUTO-GENERATED by apps/web/scripts/generate-jobs-data.mjs — do not edit by hand.\n" +
  "// Inputs: all five wave1 source files, canonical registry/taxonomy, opening validations (including the wave11 43North overlay), image audit, and dedup audit.\n" +
  "// Regenerate with: node apps/web/scripts/generate-jobs-data.mjs\n\n" +
  'import type { ImageReference, OpportunityKind, RawJobPosting, RawJobSource, Sector, SourceTier } from "../jobs/types";\n\n' +
  "export type ReviewedImageReference = ImageReference & {\n" +
  "  directPublisherRelationship: string;\n" +
  "  likelyKind: string;\n" +
  "  imageAuditRecommendation: 'usable-contextually' | 'logo-only';\n" +
  "};\n\n" +
  "export type BuffaloBoardAttribution = {\n" +
  "  boardName: string;\n" +
  "  boardSourceTier: 'local-board';\n" +
  "  boardSourceUrl: string;\n" +
  "  boardHomeUrl: string;\n" +
  "  boardListingUrl: string;\n" +
  "  boardApplyUrl: string;\n" +
  "  canonicalApplicationUrl: string;\n" +
  "  canonicalApplicationHttpStatus: number;\n" +
  "  boardApiHttpStatus: number;\n" +
  "  portfolioEmployer: string;\n" +
  "  companySlug: string | null;\n" +
  "  companyDomain: string | null;\n" +
  "  boardLocations: readonly string[];\n" +
  "  logoCandidates: readonly {\n" +
  "    kind: string;\n" +
  "    imageUrl: string;\n" +
  "    imageSourceUrl: string;\n" +
  "    observedHttpStatus: number | null;\n" +
  "  }[];\n" +
  "};\n\n" +
  "export type BuffaloSalaryEvidence = {\n" +
  "  provenance: 'canonical-application-detail';\n" +
  "  canonicalText: string | null;\n" +
  "  canonicalSourceUrl: string;\n" +
  "  canonicalHttpStatus: number;\n" +
  "  boardText: string | null;\n" +
  "  boardPay: Readonly<Record<string, unknown>> | null;\n" +
  "  boardSourceUrl: string;\n" +
  "  evidence: string | null;\n" +
  "};\n\n" +
  "export type BuffaloJobSeed = Omit<RawJobPosting, 'image'> & {\n" +
  "  id: string;\n" +
  "  externalId: string;\n" +
  "  sourceId: string;\n" +
  "  source: Omit<RawJobSource, 'image'> & {\n" +
  "    image: ReviewedImageReference | null;\n" +
  "    boardName?: string;\n" +
  "    boardSourceUrl?: string;\n" +
  "    boardListingUrl?: string;\n" +
  "  };\n" +
  "  sourceUrl: string;\n" +
  "  sourceTier: SourceTier;\n" +
  "  sector: Sector;\n" +
  "  sectors: readonly Sector[];\n" +
  "  opportunityKind: OpportunityKind;\n" +
  "  opportunityKinds: readonly OpportunityKind[];\n" +
  "  title: string;\n" +
  "  employer: string;\n" +
  "  organization: string;\n" +
  "  url: string;\n" +
  "  applicationUrl: string;\n" +
  "  pay: string | null;\n" +
  "  location: string | null;\n" +
  "  deadline: string | null;\n" +
  "  freshness: 'current';\n" +
  "  image: ReviewedImageReference | null;\n" +
  "  activeAtSource: true;\n" +
  "  checkedAt: string;\n" +
  "  original: {\n" +
  "    title: string | null;\n" +
  "    pay: string | null;\n" +
  "    location: string | null;\n" +
  "    deadline: string | null;\n" +
  "    url: string | null;\n" +
  "  };\n" +
  "  validationEvidence: string;\n" +
  "  sourceProvenance: readonly {\n" +
  "    dataset: string;\n" +
  "    validationFile: string;\n" +
  "    sourceId: string;\n" +
  "    sourceTier: SourceTier;\n" +
  "    organization: string;\n" +
  "    sourceUrl: string;\n" +
  "    openingUrl: string;\n" +
  "    applicationUrl: string;\n" +
  "    title: string;\n" +
  "    pay: string | null;\n" +
  "    location: string | null;\n" +
  "    deadline: string | null;\n" +
  "    checkedAt: string;\n" +
  "    boardAttribution?: BuffaloBoardAttribution;\n" +
  "    salaryEvidence?: BuffaloSalaryEvidence;\n" +
  "  }[];\n" +
  "  boardAttribution?: BuffaloBoardAttribution;\n" +
  "  salaryEvidence?: BuffaloSalaryEvidence;\n" +
  "  relatedSourceIds?: readonly string[];\n" +
  "  relatedOpeningUrls?: readonly string[];\n" +
  "};\n\n" +
  "export const BUFFALO_JOBS = " +
  JSON.stringify(jobs, null, 2) +
  " satisfies readonly BuffaloJobSeed[];\n\n" +
  "export const BUFFALO_JOB_SEED_METADATA = " +
  JSON.stringify(metadata, null, 2) +
  " as const;\n\n" +
  "export const BUFFALO_JOB_SEED = BUFFALO_JOBS;\n";

writeFileSync(INPUTS.seedTsPath, tsBody);

console.log(
  JSON.stringify(
    {
      outputJson: INPUTS.seedJsonPath,
      outputTs: INPUTS.seedTsPath,
      candidateActiveValidationRecords: candidateRecords.length,
      outputJobCount: jobs.length,
      excluded,
      highConfidenceMergedClusters: highClusters.length,
      imageAttachedCount: jobs.filter((job) => job.image !== null).length,
      imageProvenanceAudit,
    },
    null,
    2,
  ),
);

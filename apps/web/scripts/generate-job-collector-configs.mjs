#!/usr/bin/env node

/**
 * Generate runtime-safe collector configuration from the research artifacts.
 *
 * The generated module contains only deterministic data and type imports. It
 * never reads the filesystem or performs network work at runtime. P0 research
 * records whose adapter is not implemented remain validated by generation but
 * are not emitted into the runtime module.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
const appRoot = join(dirname(scriptPath), "..");
const repoRoot = join(appRoot, "..", "..");
const P0_PATH = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave4-p0-collector-configs.json",
);
const REGISTRY_PATH = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave3-canonical-source-registry.json",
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
const OUT_PATH = join(appRoot, "src", "jobs", "collectorConfigs.ts");

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SOURCE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SUPPORTED_P0_ADAPTERS = new Set([
  "crelate-rss",
  "haley-rss",
  "pinpoint-postings-json",
  "workable-xml-stream",
  "workday-cxs",
  "greenhouse-board-api",
  "lever-postings-api",
  "successfactors-rss",
  "peopleadmin-atom",
  "wordpress-rest",
  "ukg-pro-recruiting",
  "icims-portal",
  "icims-career-site",
  "findly-search-api",
  "statejobsny-vacancy-table",
  "recruitfront-board",
  "infor-landmark-jobs",
  "paylocity-board",
  "talentbrew-jsonld",
  "icims-jsonld",
  "paylocity-detail-jsonld",
  "paylocity-page-data",
]);
const JSONLD_P0_ADAPTERS = new Set([
  "talentbrew-jsonld",
  "icims-jsonld",
  "paylocity-detail-jsonld",
  "paylocity-page-data",
]);
const ALLOWED_METHODS = new Set(["GET", "POST"]);
const ALLOWED_HEADERS = new Set(["accept", "content-type"]);
const MAX_PAGES = 50;
const MAX_JOBS = 1000;
const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_JSONLD_FRESHNESS = "current";

const RUNTIME_SECTORS = new Set([
  "education",
  "healthcare",
  "public_service",
  "arts_culture",
  "nonprofit_community",
  "finance_insurance",
  "professional_services",
  "technology",
  "manufacturing",
  "construction_trades",
  "energy_utilities",
  "logistics_transportation",
  "retail_hospitality_food",
  "media",
  "training_apprenticeship",
  "multi_sector_board",
  "unknown",
]);
const RUNTIME_OPPORTUNITY_KINDS = new Set([
  "job",
  "internship",
  "apprenticeship",
  "civil_service_job",
  "civil_service_exam",
  "training",
  "contract",
  "temporary",
  "unknown",
]);

const readJson = (path) => {
  if (!existsSync(path)) {
    throw new Error(`Missing required research input: ${path}`);
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(
      `Could not parse JSON input ${path}: ${
        error instanceof Error ? error.message : String(error)
      }`,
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

const requireHttpsUrl = (value, label, { allowTemplate = false } = {}) => {
  const raw = requireString(value, label);
  if (!raw.startsWith("https://")) {
    fail(`${label} must use HTTPS: ${raw}`);
  }
  const candidate = allowTemplate
    ? raw.replace(/\{[^{}]+\}/g, "placeholder")
    : raw;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") {
      fail(`${label} must use HTTPS: ${raw}`);
    }
  } catch {
    fail(`${label} is not a valid HTTPS URL: ${raw}`);
  }
  return raw;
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

const compactJson = (value) => JSON.stringify(value);

const validateHeaders = (headers, label) => {
  if (headers === null || headers === undefined) return {};
  if (!isRecord(headers)) fail(`${label} must be an object`);
  const normalized = {};
  for (const [key, value] of Object.entries(headers)) {
    const lowerKey = key.toLowerCase();
    if (!ALLOWED_HEADERS.has(lowerKey)) {
      fail(`${label} contains an arbitrary header: ${key}`);
    }
    if (typeof value !== "string" || value.trim() === "") {
      fail(`${label}.${key} must be a non-empty string`);
    }
    if (/token|secret|authorization|api[-_]?key|cookie/i.test(value)) {
      fail(`${label}.${key} looks like a secret or session value`);
    }
    normalized[key] = value;
  }
  return normalized;
};

const validateRequest = (endpoint, label) => {
  if (!isRecord(endpoint)) fail(`${label} must be an object`);
  const url = requireHttpsUrl(endpoint.url, `${label}.url`, {
    allowTemplate: true,
  });
  const method = requireString(
    endpoint.method,
    `${label}.method`,
  ).toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    fail(`${label}.method is not supported: ${method}`);
  }
  validateHeaders(endpoint.headers, `${label}.headers`);
  if (
    endpoint.query !== null &&
    endpoint.query !== undefined &&
    !isRecord(endpoint.query)
  ) {
    fail(`${label}.query must be an object or null`);
  }
  if (
    endpoint.body !== null &&
    endpoint.body !== undefined &&
    !isRecord(endpoint.body)
  ) {
    fail(`${label}.body must be an object or null`);
  }
  const serialized = compactJson({
    query: endpoint.query ?? null,
    body: endpoint.body ?? null,
  });
  if (
    /token|secret|authorization|api[-_]?key|password|cookie/i.test(serialized)
  ) {
    fail(`${label} contains a secret-like request field`);
  }
  return { url, method };
};

const validateDetailEndpoint = (endpoint, label) => {
  if (!isRecord(endpoint)) fail(`${label} must be an object`);
  const urlTemplate = requireHttpsUrl(
    endpoint.urlTemplate,
    `${label}.urlTemplate`,
    {
      allowTemplate: true,
    },
  );
  const method = requireString(
    endpoint.method,
    `${label}.method`,
  ).toUpperCase();
  if (method !== "GET") fail(`${label}.method must be GET`);
  validateHeaders(endpoint.headers, `${label}.headers`);
  return { urlTemplate, method };
};

const requireBoundedPagination = (pagination, label) => {
  if (!isRecord(pagination)) fail(`${label} must be an object`);
  requireString(pagination.type, `${label}.type`);
  assertArray(pagination.parameters, `${label}.parameters`);
  if (
    pagination.parameters.some(
      (parameter) => typeof parameter !== "string" || parameter.trim() === "",
    )
  ) {
    fail(`${label}.parameters must contain only non-empty strings`);
  }
  assertUnique(pagination.parameters, `${label} pagination parameter`);
  if (pagination.parameters.length > 12) {
    fail(`${label}.parameters is unbounded or too broad`);
  }
  if (pagination.stop !== undefined)
    requireString(pagination.stop, `${label}.stop`);
  return {
    type: pagination.type,
    parameters: pagination.parameters,
  };
};

const runtimeSector = (value, label) => {
  const map = {
    "public-service": "public_service",
    "arts-culture": "arts_culture",
    "nonprofit-community": "nonprofit_community",
    "finance-insurance": "finance_insurance",
    "professional-services": "professional_services",
    "construction-trades": "construction_trades",
    "energy-utilities": "energy_utilities",
    "logistics-transportation": "logistics_transportation",
    "retail-hospitality-food": "retail_hospitality_food",
    "training-apprenticeship": "training_apprenticeship",
    "multi-sector-board": "multi_sector_board",
  };
  const mapped = map[value] ?? value;
  if (!RUNTIME_SECTORS.has(mapped))
    fail(`${label} has unknown runtime sector: ${value}`);
  return mapped;
};

const runtimeOpportunityKind = (value, label) => {
  const map = {
    "civil-service-job": "civil_service_job",
    "civil-service-exam": "civil_service_exam",
  };
  const mapped = map[value] ?? value;
  if (!RUNTIME_OPPORTUNITY_KINDS.has(mapped)) {
    fail(`${label} has unknown runtime opportunity kind: ${value}`);
  }
  return mapped;
};

const registry = readJson(REGISTRY_PATH);
const taxonomy = readJson(TAXONOMY_PATH);
const p0 = readJson(P0_PATH);
const overlay43North = readJson(OVERLAY_43NORTH_PATH);

if (!isRecord(registry) || !Array.isArray(registry.sources)) {
  fail("Canonical source registry must contain a sources array");
}
if (!isRecord(taxonomy) || !Array.isArray(taxonomy.mappings)) {
  fail("Source taxonomy must contain a mappings array");
}
if (!isRecord(p0) || !Array.isArray(p0.p0) || !isRecord(p0.selection)) {
  fail("P0 collector config must contain p0 and selection objects");
}
if (!isRecord(overlay43North)) {
  fail("43North overlay must contain an object");
}
const overlaySourceId = "43north-jobs-43north-org-jobs";
const overlayVerifiedAt = requireString(
  overlay43North.verifiedAt,
  "43North overlay verifiedAt",
);
if (!ISO_DATE_PATTERN.test(overlayVerifiedAt)) {
  fail(`Invalid 43North overlay verifiedAt: ${overlayVerifiedAt}`);
}
const verifiedAt = requireString(p0.verifiedAt, "P0 verifiedAt");
if (!ISO_DATE_PATTERN.test(verifiedAt))
  fail(`Invalid P0 verifiedAt: ${verifiedAt}`);
if (p0.selection.p0Count !== p0.p0.length) {
  fail(
    `P0 selection count ${p0.selection.p0Count} does not match ${p0.p0.length}`,
  );
}
if (p0.p0.length === 0) fail("P0 collector config cannot be empty");

const registrySources = registry.sources;
const registryByUrl = new Map();
const registryByOrganization = new Map();
for (const source of registrySources) {
  if (!isRecord(source))
    fail("Every canonical registry source must be an object");
  const id = requireString(source.id, "canonical source id");
  if (!SOURCE_ID_PATTERN.test(id))
    fail(`Canonical source id is not a stable slug: ${id}`);
  const sourceUrl = requireHttpsUrl(
    source.sourceUrl,
    `canonical source ${id} sourceUrl`,
  );
  requireString(source.organization, `canonical source ${id} organization`);
  requireString(source.sourceTier, `canonical source ${id} sourceTier`);
  requireString(source.platform, `canonical source ${id} platform`);
  requireString(source.verifiedAt, `canonical source ${id} verifiedAt`);
  assertArray(
    source.representativeOpenings,
    `canonical source ${id} representativeOpenings`,
  );
  const aliases = [sourceUrl, ...(source.mergedSourceUrls ?? [])];
  for (const alias of aliases) {
    if (typeof alias !== "string")
      fail(`Canonical source ${id} has a non-string URL alias`);
    requireHttpsUrl(alias, `canonical source ${id} URL alias`);
    const existing = registryByUrl.get(alias);
    if (existing && existing.id !== id) {
      fail(`Canonical source URL alias maps to multiple IDs: ${alias}`);
    }
    registryByUrl.set(alias, source);
  }
  const sameOrganization =
    registryByOrganization.get(source.organization) ?? [];
  sameOrganization.push(source);
  registryByOrganization.set(source.organization, sameOrganization);
}
assertUnique(
  registrySources.map((source) => source.id),
  "canonical source id",
);

const taxonomyById = new Map();
for (const mapping of taxonomy.mappings) {
  if (!isRecord(mapping)) fail("Every taxonomy mapping must be an object");
  const id = requireString(mapping.sourceId, "taxonomy sourceId");
  if (taxonomyById.has(id)) fail(`Duplicate taxonomy sourceId: ${id}`);
  if (!registrySources.some((source) => source.id === id)) {
    fail(`Taxonomy sourceId is not canonical: ${id}`);
  }
  assertArray(mapping.sectors, `taxonomy ${id} sectors`);
  assertArray(
    mapping.defaultOpportunityKinds,
    `taxonomy ${id} defaultOpportunityKinds`,
  );
  assertArray(mapping.geographyScope, `taxonomy ${id} geographyScope`);
  requireString(
    mapping.automationReadiness,
    `taxonomy ${id} automationReadiness`,
  );
  requireString(mapping.priority, `taxonomy ${id} priority`);
  taxonomyById.set(id, mapping);
}

const resolveCanonicalSource = (record) => {
  const sourceUrl = requireHttpsUrl(
    record.sourceUrl,
    `P0 ${record.sourceId} sourceUrl`,
  );
  const direct = registryByUrl.get(sourceUrl);
  if (direct) return direct;
  const byOrganization = registryByOrganization.get(record.organization) ?? [];
  if (byOrganization.length === 1) return byOrganization[0];
  const endpointMatches = byOrganization.filter((source) =>
    (source.mergedSourceUrls ?? []).includes(record.sourceUrl),
  );
  if (endpointMatches.length === 1) return endpointMatches[0];
  fail(
    `Could not resolve P0 ${record.sourceId} to one canonical registry source`,
  );
};

const concreteUrl = (value) =>
  typeof value === "string" &&
  value.startsWith("https://") &&
  !/[{}]/.test(value)
    ? value
    : null;

const jsonLdUrlFor = (record, canonicalSource) => {
  const candidates = [
    ...(Array.isArray(canonicalSource.representativeOpenings)
      ? canonicalSource.representativeOpenings.map((opening) => opening.url)
      : []),
    record.detailEndpoint.urlTemplate,
    record.listingEndpoint.url,
  ];
  for (const candidate of candidates) {
    const safe = concreteUrl(candidate);
    if (safe) return safe;
  }
  return null;
};

const workdayParts = (url, label) => {
  const parsed = new URL(url.replace(/\{[^{}]+\}/g, "placeholder"));
  const match = parsed.pathname.match(/^\/wday\/cxs\/([^/]+)\/([^/]+)\/jobs$/);
  if (!match) fail(`${label} is not a Workday CXS jobs endpoint: ${url}`);
  return { host: parsed.origin, tenant: match[1], board: match[2] };
};

const greenhouseParts = (url, label) => {
  const parsed = new URL(url.replace(/\{[^{}]+\}/g, "placeholder"));
  const match = parsed.pathname.match(/^\/v1\/boards\/([^/]+)\/jobs$/);
  if (!match) fail(`${label} is not a Greenhouse board endpoint: ${url}`);
  return { apiBaseUrl: `${parsed.origin}/v1/boards`, boardToken: match[1] };
};

const leverParts = (url, label) => {
  const parsed = new URL(url.replace(/\{[^{}]+\}/g, "placeholder"));
  const match = parsed.pathname.match(/^\/v0\/postings\/([^/]+)$/);
  if (!match) fail(`${label} is not a Lever postings endpoint: ${url}`);
  return { apiBaseUrl: `${parsed.origin}/v0/postings`, companySlug: match[1] };
};

const successFactorsParts = (listingUrl, detailTemplate, label) => {
  const listing = new URL(listingUrl);
  if (listing.pathname !== "/services/rss/job/") {
    fail(`${label} listing is not a SuccessFactors RSS feed: ${listingUrl}`);
  }
  const site = detailTemplate.match(
    /^(https:\/\/[^/{}]+(?:\/[^/{}]+)?)\/job\//,
  );
  if (!site || new URL(site[1]).origin !== listing.origin) {
    fail(
      `${label} detailEndpoint.urlTemplate must be {siteUrl}/job/... on the feed host`,
    );
  }
  return {
    siteUrl: site[1],
    locale: listing.searchParams.get("locale") ?? "en_US",
  };
};

const peopleAdminParts = (url, label) => {
  const parsed = new URL(url);
  if (parsed.pathname !== "/postings/search.atom") {
    fail(`${label} is not a PeopleAdmin postings Atom feed: ${url}`);
  }
  return { siteUrl: parsed.origin };
};

const wordPressParts = (record, url, label) => {
  const parsed = new URL(url);
  const match = parsed.pathname.match(/^(\/wp-json\/wp\/v2)\/([a-z0-9_-]+)$/);
  if (!match) fail(`${label} is not a WordPress REST collection: ${url}`);
  const taxonomies = record.wordpressTaxonomies ?? {};
  if (!isRecord(taxonomies))
    fail(`${label} wordpressTaxonomies must be an object`);
  const parts = {
    apiBaseUrl: `${parsed.origin}${match[1]}`,
    postType: match[2],
  };
  if (taxonomies.location !== undefined) {
    parts.locationTaxonomy = requireString(
      taxonomies.location,
      `${label} wordpressTaxonomies.location`,
    );
  }
  if (taxonomies.employmentType !== undefined) {
    parts.employmentTaxonomy = requireString(
      taxonomies.employmentType,
      `${label} wordpressTaxonomies.employmentType`,
    );
  }
  return parts;
};

const ukgParts = (url, label) => {
  const parsed = new URL(url);
  const match = parsed.pathname.match(
    /^(\/[^/]+\/JobBoard\/[0-9a-f-]{36})\/JobBoardView\/LoadSearchResults$/i,
  );
  if (!match) fail(`${label} is not a UKG job board search endpoint: ${url}`);
  return { boardUrl: `${parsed.origin}${match[1]}` };
};

const icimsPortalParts = (url, label) => {
  const parsed = new URL(url);
  if (
    !parsed.hostname.endsWith(".icims.com") ||
    parsed.pathname !== "/sitemap.xml"
  ) {
    fail(`${label} is not an iCIMS portal sitemap: ${url}`);
  }
  return { portalUrl: parsed.origin };
};

const icimsCareerSiteParts = (record, url, label) => {
  const parsed = new URL(url);
  if (parsed.pathname !== "/api/jobs") {
    fail(`${label} is not an iCIMS career-site /api/jobs endpoint: ${url}`);
  }
  const query = {};
  for (const [key, value] of Object.entries(
    record.listingEndpoint.query ?? {},
  )) {
    if (key === "page" || key === "limit") continue;
    query[key] = requireString(value, `${label}.query.${key}`);
  }
  return { siteUrl: parsed.origin, query };
};

const findlyParts = (record, url, label) => {
  const parsed = new URL(url);
  if (parsed.pathname !== "/api/job/search") {
    fail(`${label} is not a Findly job search endpoint: ${url}`);
  }
  const query = record.listingEndpoint.query ?? {};
  const atsPortalIds = assertArray(
    record.findlyPortalIds,
    `${label} findlyPortalIds`,
  ).map((id) => requireString(id, `${label} findlyPortalIds[]`));
  if (atsPortalIds.length === 0) fail(`${label} findlyPortalIds is empty`);
  const parts = {
    apiUrl: `${parsed.origin}${parsed.pathname}`,
    companyName: requireString(query.companyName, `${label}.query.companyName`),
    query:
      query.query === undefined
        ? ""
        : requireString(query.query, `${label}.query.query`),
    atsPortalIds,
  };
  if (record.regions !== undefined) {
    parts.regions = assertArray(record.regions, `${label} regions`).map(
      (region) => requireString(region, `${label} regions[]`),
    );
  }
  return parts;
};

const stateJobsNyParts = (record, url, label) => {
  const parsed = new URL(url);
  if (
    parsed.hostname !== "statejobs.ny.gov" ||
    parsed.pathname !== "/public/vacancyTable.cfm"
  ) {
    fail(`${label} is not the StateJobsNY public vacancy table: ${url}`);
  }
  const regions = Object.keys(record.listingEndpoint.query ?? {})
    .map((key) => /^region(\d+)$/.exec(key)?.[1])
    .filter(Boolean);
  if (regions.length === 0) fail(`${label} query names no region`);
  const counties = assertArray(record.counties, `${label} counties`).map(
    (county) => requireString(county, `${label} counties[]`),
  );
  if (counties.length === 0) fail(`${label} counties is empty`);
  return { regions, counties };
};

const recruitFrontParts = (record, url, label) => {
  const parsed = new URL(url);
  if (
    !parsed.hostname.endsWith(".recruitfront.com") ||
    parsed.pathname !== "/JobBoard"
  ) {
    fail(`${label} is not a RecruitFront /JobBoard page: ${url}`);
  }
  const tenants = assertArray(
    record.recruitFrontTenants,
    `${label} recruitFrontTenants`,
  ).map((tenant) => {
    const value = requireString(tenant, `${label} recruitFrontTenants[]`);
    if (!/^[a-z0-9-]+$/.test(value)) {
      fail(`${label} recruitFrontTenants has an invalid subdomain: ${value}`);
    }
    return value;
  });
  if (tenants.length === 0) fail(`${label} recruitFrontTenants is empty`);
  assertUnique(tenants, `${label} RecruitFront tenant`);
  return { boardUrl: parsed.origin, tenants };
};

const inforLandmarkParts = (record, url, label) => {
  const parsed = new URL(url);
  const match = parsed.pathname.match(
    /^(\/[^/]+\/Jobs)\/list\/JobPosting\.JobSearchList$/,
  );
  if (!match) {
    fail(`${label} is not an Infor Landmark Jobs list endpoint: ${url}`);
  }
  const query = record.listingEndpoint.query ?? {};
  const board = requireString(
    query["csk.JobBoard"],
    `${label}.query.csk.JobBoard`,
  );
  const hrOrganization = requireString(
    query["csk.HROrganization"],
    `${label}.query.csk.HROrganization`,
  );
  const jobBoards =
    record.inforJobBoards === undefined
      ? [board]
      : assertArray(record.inforJobBoards, `${label} inforJobBoards`).map(
          (value) => requireString(value, `${label} inforJobBoards[]`),
        );
  if (jobBoards[0] !== board) {
    fail(`${label} inforJobBoards must start with the listing board ${board}`);
  }
  assertUnique(jobBoards, `${label} Infor job board`);
  return {
    appUrl: `${parsed.origin}${match[1]}`,
    hrOrganization,
    jobBoards,
  };
};

const paylocityParts = (url, label) => {
  const parsed = new URL(url);
  if (
    parsed.hostname !== "recruiting.paylocity.com" ||
    !/^\/recruiting\/jobs\/All\/[0-9a-f-]{36}\/[^/]+$/i.test(parsed.pathname)
  ) {
    fail(
      `${label} is not a Paylocity /recruiting/jobs/All/{guid} board: ${url}`,
    );
  }
  return { boardUrl: `${parsed.origin}${parsed.pathname}` };
};

/**
 * Tenants that name locations after their own buildings or stores: the
 * address each name stands for, so WNY scope and JobPosting addresses hold.
 */
const siteLocationsFor = (record, label) => {
  if (record.siteLocations === undefined) return {};
  if (!isRecord(record.siteLocations)) {
    fail(`${label} siteLocations must be an object`);
  }
  const entries = Object.entries(record.siteLocations);
  if (entries.length === 0) fail(`${label} siteLocations is empty`);
  for (const [site, address] of entries) {
    requireString(site, `${label} siteLocations key`);
    requireString(address, `${label} siteLocations.${site}`);
  }
  return { siteLocations: Object.fromEntries(entries) };
};

/** Where every posting on a portal is, when entries carry no location. */
const fixedLocationFor = (record, label) =>
  record.location === undefined
    ? {}
    : { location: requireString(record.location, `${label} location`) };

const numberFromBody = (record, key, fallback) => {
  const body = record.listingEndpoint.body;
  const value = isRecord(body) ? body[key] : null;
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? Math.min(value, 100)
    : fallback;
};

const sourceMetadata = (canonicalSource, mapping) => {
  const sector = runtimeSector(
    mapping.sectors[0] ?? "unknown",
    `taxonomy ${canonicalSource.id}`,
  );
  const opportunityKind = runtimeOpportunityKind(
    mapping.defaultOpportunityKinds[0] ?? "job",
    `taxonomy ${canonicalSource.id}`,
  );
  const geography = mapping.geographyScope.join(", ");
  return {
    sourceId: canonicalSource.id,
    organization: canonicalSource.organization,
    sourceUrl: canonicalSource.sourceUrl,
    sourceTier: canonicalSource.sourceTier,
    sector,
    geography,
    platform: canonicalSource.platform,
    verifiedAt: canonicalSource.verifiedAt,
    opportunityKind,
  };
};

/** Names an employer's own pages use for it ("Calspan LLC" for Calspan). */
const organizationAliasesFor = (canonicalSource) => {
  if (canonicalSource.organizationAliases === undefined) return {};
  const aliases = assertArray(
    canonicalSource.organizationAliases,
    `canonical source ${canonicalSource.id} organizationAliases`,
  ).map((alias) =>
    requireString(
      alias,
      `canonical source ${canonicalSource.id} organizationAliases[]`,
    ),
  );
  return aliases.length > 0 ? { organizationAliases: aliases } : {};
};

const baseConfig = (canonicalSource, mapping) => {
  const metadata = sourceMetadata(canonicalSource, mapping);
  return {
    canonicalSourceId: canonicalSource.id,
    sourceId: canonicalSource.id,
    source: {
      sourceId: metadata.sourceId,
      organization: metadata.organization,
      sourceUrl: metadata.sourceUrl,
      sourceTier: metadata.sourceTier,
      sector: metadata.sector,
      geography: metadata.geography,
      platform: metadata.platform,
      verifiedAt: metadata.verifiedAt,
    },
    organization: metadata.organization,
    ...organizationAliasesFor(canonicalSource),
    sourceUrl: metadata.sourceUrl,
    sourceTier: metadata.sourceTier,
    sector: metadata.sector,
    geography: metadata.geography,
    platform: metadata.platform,
    opportunityKind: metadata.opportunityKind,
  };
};

const supportedConfig = (record, canonicalSource, mapping) => {
  const adapter = requireString(
    record.platformAdapter,
    `P0 ${record.sourceId} platformAdapter`,
  );
  const listing = validateRequest(
    record.listingEndpoint,
    `P0 ${record.sourceId} listingEndpoint`,
  );
  validateDetailEndpoint(
    record.detailEndpoint,
    `P0 ${record.sourceId} detailEndpoint`,
  );
  const pagination = requireBoundedPagination(
    record.pagination,
    `P0 ${record.sourceId} pagination`,
  );
  const base = baseConfig(canonicalSource, mapping);

  if (adapter === "workday-cxs") {
    const parts = workdayParts(
      listing.url,
      `P0 ${record.sourceId} listingEndpoint`,
    );
    const body = record.listingEndpoint.body;
    const searchText =
      isRecord(body) && typeof body.searchText === "string"
        ? body.searchText
        : "";
    const appliedFacets =
      isRecord(body) && isRecord(body.appliedFacets) ? body.appliedFacets : {};
    return {
      adapter,
      ...base,
      ...parts,
      ...siteLocationsFor(record, `P0 ${record.sourceId}`),
      searchText,
      appliedFacets,
      pageSize: numberFromBody(record, "limit", DEFAULT_PAGE_SIZE),
      maxPages: MAX_PAGES,
      maxJobs: MAX_JOBS,
      includeDetails: true,
      pagination,
    };
  }

  if (adapter === "greenhouse-board-api") {
    const parts = greenhouseParts(
      listing.url,
      `P0 ${record.sourceId} listingEndpoint`,
    );
    return {
      adapter,
      ...base,
      ...parts,
      maxJobs: MAX_JOBS,
      // The list response already carries content=true descriptions.
      includeDetails: false,
      pagination,
    };
  }

  if (adapter === "successfactors-rss") {
    const detail = validateDetailEndpoint(
      record.detailEndpoint,
      `P0 ${record.sourceId} detailEndpoint`,
    );
    return {
      adapter,
      ...base,
      ...successFactorsParts(
        listing.url,
        detail.urlTemplate,
        `P0 ${record.sourceId}`,
      ),
      maxJobs: MAX_JOBS,
      pagination,
    };
  }

  if (adapter === "peopleadmin-atom") {
    return {
      adapter,
      ...base,
      ...peopleAdminParts(listing.url, `P0 ${record.sourceId} listingEndpoint`),
      ...fixedLocationFor(record, `P0 ${record.sourceId}`),
      maxJobs: MAX_JOBS,
      pagination,
    };
  }

  if (adapter === "wordpress-rest") {
    return {
      adapter,
      ...base,
      ...wordPressParts(
        record,
        listing.url,
        `P0 ${record.sourceId} listingEndpoint`,
      ),
      pageSize: 100,
      maxPages: MAX_PAGES,
      maxJobs: MAX_JOBS,
      // Sources whose records carry empty content and state the description
      // and pay only on the posting page (West Herr).
      // JSON output drops the key when undefined.
      includeDetails: record.includeDetails === true ? true : undefined,
      pagination,
    };
  }

  if (adapter === "ukg-pro-recruiting") {
    return {
      adapter,
      ...base,
      ...ukgParts(listing.url, `P0 ${record.sourceId} listingEndpoint`),
      pageSize: 50,
      maxJobs: MAX_JOBS,
      includeDetails: true,
      pagination,
    };
  }

  if (adapter === "icims-portal") {
    return {
      adapter,
      ...base,
      ...icimsPortalParts(listing.url, `P0 ${record.sourceId} listingEndpoint`),
      maxJobs: MAX_JOBS,
      pagination,
    };
  }

  if (adapter === "icims-career-site") {
    return {
      adapter,
      ...base,
      ...icimsCareerSiteParts(
        record,
        listing.url,
        `P0 ${record.sourceId} listingEndpoint`,
      ),
      pageSize: 100,
      maxJobs: MAX_JOBS,
      pagination,
    };
  }

  if (adapter === "findly-search-api") {
    return {
      adapter,
      ...base,
      ...findlyParts(record, listing.url, `P0 ${record.sourceId}`),
      pageSize: 100,
      maxPages: MAX_PAGES,
      pagination,
    };
  }

  if (adapter === "statejobsny-vacancy-table") {
    return {
      adapter,
      ...base,
      ...stateJobsNyParts(record, listing.url, `P0 ${record.sourceId}`),
      maxJobs: MAX_JOBS,
      pagination,
    };
  }

  if (adapter === "recruitfront-board") {
    return {
      adapter,
      ...base,
      ...recruitFrontParts(record, listing.url, `P0 ${record.sourceId}`),
      maxJobs: MAX_JOBS,
      pagination,
    };
  }

  if (adapter === "infor-landmark-jobs") {
    return {
      adapter,
      ...base,
      ...inforLandmarkParts(
        record,
        listing.url,
        `P0 ${record.sourceId} listingEndpoint`,
      ),
      pageSize: 100,
      maxJobs: MAX_JOBS,
      includeDetails: true,
      pagination,
    };
  }

  if (adapter === "paylocity-board") {
    return {
      adapter,
      ...base,
      ...paylocityParts(listing.url, `P0 ${record.sourceId} listingEndpoint`),
      maxJobs: MAX_JOBS,
      includeDetails: true,
      pagination,
    };
  }

  if (adapter === "pinpoint-postings-json") {
    const url = new URL(listing.url);
    if (
      !url.hostname.endsWith(".pinpointhq.com") ||
      url.pathname !== "/postings.json"
    )
      fail(`Invalid Pinpoint listing: ${listing.url}`);
    return {
      adapter,
      ...base,
      siteUrl: url.origin,
      maxJobs: MAX_JOBS,
      pagination,
    };
  }
  if (adapter === "workable-xml-stream") {
    if (listing.url !== "https://www.workable.com/boards/workable.xml")
      fail("Invalid global Workable URL");
    return {
      adapter,
      ...base,
      maxJobs: 10000,
      maxFragmentChars: 2000000,
      pagination,
    };
  }

  if (adapter === "haley-rss") {
    const url = new URL(listing.url);
    if (url.protocol !== "https:" || url.pathname !== "/rss/rss.smpl")
      fail(`Invalid Haley RSS listing: ${listing.url}`);
    return { adapter, ...base, feedUrl: url.href, pagination };
  }

  if (adapter === "crelate-rss") {
    const tenant = requireString(
      record.crelateTenant,
      `P0 ${record.sourceId} crelateTenant`,
    );
    if (!/^[A-Za-z0-9_-]+$/.test(tenant))
      fail(`Invalid Crelate tenant: ${tenant}`);
    if (listing.url !== `https://jobs.crelate.com/portal/${tenant}/rss`)
      fail(`Crelate listing/tenant mismatch: ${record.sourceId}`);
    return { adapter, ...base, tenant, pagination };
  }

  if (adapter === "lever-postings-api") {
    const parts = leverParts(
      listing.url,
      `P0 ${record.sourceId} listingEndpoint`,
    );
    return {
      adapter,
      ...base,
      ...parts,
      locationFilters:
        record.leverLocations === undefined
          ? undefined
          : assertArray(
              record.leverLocations,
              `P0 ${record.sourceId} leverLocations`,
            ).map((value) =>
              requireString(value, `P0 ${record.sourceId} leverLocations[]`),
            ),
      pageSize: 100,
      maxPages: MAX_PAGES,
      maxJobs: MAX_JOBS,
      includeDetails: true,
      pagination,
    };
  }

  if (JSONLD_P0_ADAPTERS.has(adapter)) {
    const url = jsonLdUrlFor(record, canonicalSource);
    if (!url) return null;
    return {
      adapter: "jsonld",
      ...base,
      url,
      freshness: DEFAULT_JSONLD_FRESHNESS,
      pagination,
    };
  }

  return null;
};

const p0Ids = p0.p0.map((record) =>
  requireString(record.sourceId, "P0 sourceId"),
);
assertUnique(p0Ids, "P0 sourceId");

const generatedConfigs = [];
const unsupported = [];
for (const record of p0.p0) {
  if (!isRecord(record)) fail("Every P0 collector record must be an object");
  const sourceId = requireString(record.sourceId, "P0 sourceId");
  if (!SOURCE_ID_PATTERN.test(sourceId))
    fail(`P0 sourceId is not a stable slug: ${sourceId}`);
  const organization = requireString(
    record.organization,
    `P0 ${sourceId} organization`,
  );
  const adapter = requireString(
    record.platformAdapter,
    `P0 ${sourceId} platformAdapter`,
  );
  const canonicalSource = resolveCanonicalSource(record);
  const mapping = taxonomyById.get(canonicalSource.id);
  if (!mapping)
    fail(`Canonical source ${canonicalSource.id} has no taxonomy mapping`);
  if (mapping.organization !== canonicalSource.organization) {
    fail(`Taxonomy organization mismatch for ${canonicalSource.id}`);
  }
  requireHttpsUrl(record.sourceUrl, `P0 ${sourceId} sourceUrl`);
  validateRequest(record.listingEndpoint, `P0 ${sourceId} listingEndpoint`);
  validateDetailEndpoint(
    record.detailEndpoint,
    `P0 ${sourceId} detailEndpoint`,
  );
  requireBoundedPagination(record.pagination, `P0 ${sourceId} pagination`);
  if (
    record.imageCandidateStrategy !== undefined &&
    !isRecord(record.imageCandidateStrategy)
  ) {
    fail(`P0 ${sourceId} imageCandidateStrategy must be an object`);
  }

  const metadata = {
    sourceId,
    canonicalSourceId: canonicalSource.id,
    organization,
    sourceUrl: canonicalSource.sourceUrl,
    adapter,
    priority: mapping.priority,
    automationReadiness: mapping.automationReadiness,
    testedAt: record.testedAt ?? verifiedAt,
  };

  if (mapping.automationReadiness === "manual") {
    unsupported.push({
      ...metadata,
      status: "manual",
      reason:
        "Canonical taxonomy marks this source manual; no automatic runtime collector is emitted.",
    });
    continue;
  }

  if (!SUPPORTED_P0_ADAPTERS.has(adapter)) {
    unsupported.push({
      ...metadata,
      status: "unsupported",
      reason: `No runtime collector implements the P0 adapter ${adapter}; the source is retained here rather than silently dropped.`,
    });
    continue;
  }

  const config = supportedConfig(record, canonicalSource, mapping);
  if (!config) {
    unsupported.push({
      ...metadata,
      status: "unsupported",
      reason: `The ${adapter} record has no concrete HTTPS detail/list URL safe for the generic JSON-LD collector.`,
    });
    continue;
  }
  generatedConfigs.push(config);
}

unsupported.push({
  sourceId: overlaySourceId,
  canonicalSourceId: overlaySourceId,
  organization: requireString(
    overlay43North.organization,
    "43North overlay organization",
  ),
  sourceUrl: requireHttpsUrl(
    overlay43North.sourceUrl,
    "43North overlay sourceUrl",
  ),
  adapter: requireString(
    overlay43North.collectorConfig?.adapter,
    "43North overlay collectorConfig.adapter",
  ),
  priority: "P1",
  automationReadiness: "assisted",
  testedAt: overlayVerifiedAt,
  status: "unsupported",
  reason:
    "Pending Consider/Mendel adapter: the public 43North board is not a recognized runtime adapter, so no automatic collector config is emitted. Preserve board attribution and external employer/ATS canonical URLs until an adapter is implemented and reviewed.",
});

const sortedConfigs = generatedConfigs.sort((left, right) =>
  left.canonicalSourceId.localeCompare(right.canonicalSourceId),
);
const sortedUnsupported = unsupported.sort(
  (left, right) =>
    left.canonicalSourceId.localeCompare(right.canonicalSourceId) ||
    left.sourceId.localeCompare(right.sourceId),
);
assertUnique(
  sortedConfigs.map((config) => config.canonicalSourceId),
  "supported canonical source id",
);
assertUnique(
  sortedUnsupported.map(
    (record) => `${record.canonicalSourceId}:${record.sourceId}`,
  ),
  "unsupported source record",
);

const lit = (value) => JSON.stringify(value, null, 2);
const configSourceFiles = [
  "wave4-p0-collector-configs.json",
  "wave3-canonical-source-registry.json",
  "wave5-source-taxonomy.json",
  "wave11-43north.json",
];

const fileBody = `// AUTO-GENERATED by apps/web/scripts/generate-job-collector-configs.mjs — do not edit by hand.
// Inputs: ${configSourceFiles.join(", ")}.
// Regenerate with: node apps/web/scripts/generate-job-collector-configs.mjs

import type { CrelateCollectorConfig } from "./collectors/crelate";
import type { HaleyCollectorConfig } from "./collectors/haley";
import type { PinpointCollectorConfig } from "./collectors/pinpoint";
import type {
  FindlyCollectorConfig,
  GreenhouseCollectorConfig,
  IcimsCareerSiteCollectorConfig,
  IcimsPortalCollectorConfig,
  InforLandmarkCollectorConfig,
  JsonLdCollectorConfig,
  LeverCollectorConfig,
  PaylocityCollectorConfig,
  PeopleAdminAtomCollectorConfig,
  RecruitFrontCollectorConfig,
  StateJobsNyCollectorConfig,
  SuccessFactorsRssCollectorConfig,
  UkgRecruitingCollectorConfig,
  WordPressRestCollectorConfig,
  WorkdayCollectorConfig,
} from "./collectors/types";
import type { WorkableCollectorConfig } from "./collectors/workable";

export type RuntimeCollectorConfig =
  | (HaleyCollectorConfig & {
      adapter: "haley-rss";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (PinpointCollectorConfig & {
      adapter: "pinpoint-postings-json";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (WorkableCollectorConfig & {
      adapter: "workable-xml-stream";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (CrelateCollectorConfig & {
      adapter: "crelate-rss";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (WorkdayCollectorConfig & {
      adapter: "workday-cxs";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (GreenhouseCollectorConfig & {
      adapter: "greenhouse-board-api";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (LeverCollectorConfig & {
      adapter: "lever-postings-api";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (SuccessFactorsRssCollectorConfig & {
      adapter: "successfactors-rss";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (PeopleAdminAtomCollectorConfig & {
      adapter: "peopleadmin-atom";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (WordPressRestCollectorConfig & {
      adapter: "wordpress-rest";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (UkgRecruitingCollectorConfig & {
      adapter: "ukg-pro-recruiting";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (IcimsPortalCollectorConfig & {
      adapter: "icims-portal";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (IcimsCareerSiteCollectorConfig & {
      adapter: "icims-career-site";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (FindlyCollectorConfig & {
      adapter: "findly-search-api";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (StateJobsNyCollectorConfig & {
      adapter: "statejobsny-vacancy-table";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (RecruitFrontCollectorConfig & {
      adapter: "recruitfront-board";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (InforLandmarkCollectorConfig & {
      adapter: "infor-landmark-jobs";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (PaylocityCollectorConfig & {
      adapter: "paylocity-board";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    })
  | (JsonLdCollectorConfig & {
      adapter: "jsonld";
      canonicalSourceId: string;
      pagination: { type: string; parameters: readonly string[] };
    });

export const JOB_COLLECTOR_CONFIGS = ${lit(sortedConfigs)} satisfies readonly RuntimeCollectorConfig[];

/** Complete-inventory adapters safe for unattended replace-by-source refreshes. */
export const AUTOMATED_COLLECTOR_CONFIGS = JOB_COLLECTOR_CONFIGS.filter(
  (config) => config.adapter !== "jsonld",
);
`;

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, fileBody, "utf8");

console.log(
  `Generated ${sortedConfigs.length} supported collector configs; validated ${sortedUnsupported.length} unsupported/manual records -> ${OUT_PATH}`,
);

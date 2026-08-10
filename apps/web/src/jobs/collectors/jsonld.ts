import type {
  RawCompensation,
  RawJobPosting,
  RawJobSource,
  RawLocation,
} from "../types";

import {
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorJobsWithEvidence,
  collectorResult,
  CollectorError,
  employmentTypeFromText,
  externalIdFromUrl,
  fetchTextWithStatus,
  hostPolicyForUrl,
  locationInput,
  organizationMatches,
  recordValue,
  safeImageReference,
  stringField,
  stringValue,
  workModeFromText,
} from "./http";
import type {
  CollectorJobArray,
  CollectorFetchOptions,
  JsonLdCollectorConfig,
  JsonLdExtractionOptions,
  CollectorResult,
} from "./types";

type JsonRecord = Record<string, unknown>;

const DEFAULT_MAX_JSONLD_DEPTH = 32;
const DEFAULT_MAX_JSONLD_NODES = 1_000;

function boundedTraversalLimit(
  value: number | undefined,
  fallback: number,
  max: number,
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(0, Math.floor(value as number)));
}

function isJobPosting(value: JsonRecord): boolean {
  const type = value["@type"];
  const types = Array.isArray(type) ? type : [type];
  return types.some(
    (candidate) =>
      typeof candidate === "string" &&
      candidate.toLowerCase().includes("jobposting"),
  );
}

function parseJsonScriptPayloads(html: string): unknown[] {
  const payloads: unknown[] = [];
  const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html)) !== null) {
    const attributes = match[1] ?? "";
    if (!/\btype\s*=\s*["']application\/ld\+json["']/i.test(attributes)) {
      continue;
    }
    const body = (match[2] ?? "")
      .trim()
      .replace(/^<!--\s*/, "")
      .replace(/\s*-->$/, "");
    if (!body) {
      continue;
    }
    try {
      payloads.push(JSON.parse(body) as unknown);
    } catch {
      // One malformed JSON-LD block must not hide valid blocks on the page.
    }
  }
  return payloads;
}

function collectJobPostingNodes(
  value: unknown,
  output: JsonRecord[],
  maxDepth: number,
  maxNodes: number,
): { truncated: boolean; nodesVisited: number } {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  const seen = new Set<unknown>();
  let nodesVisited = 0;
  let truncated = false;

  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      continue;
    }
    if (entry.depth > maxDepth) {
      truncated = true;
      continue;
    }
    if (
      typeof entry.value === "object" &&
      entry.value !== null &&
      seen.has(entry.value)
    ) {
      continue;
    }
    if (typeof entry.value === "object" && entry.value !== null) {
      seen.add(entry.value);
    }
    nodesVisited += 1;
    if (nodesVisited > maxNodes) {
      truncated = true;
      break;
    }

    if (Array.isArray(entry.value)) {
      const array = entry.value as unknown[];
      for (let index = array.length - 1; index >= 0; index -= 1) {
        const child = array[index];
        if (typeof child === "object" && child !== null) {
          stack.push({ value: child, depth: entry.depth + 1 });
        }
      }
      continue;
    }

    const record = recordValue(entry.value);
    if (!record) {
      continue;
    }
    if (isJobPosting(record)) {
      output.push(record);
    }
    const children = Object.values(record);
    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index];
      if (typeof child === "object" && child !== null) {
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }

  return { truncated, nodesVisited };
}

function jsonLdLocation(value: unknown): string | RawLocation | null {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  const locations: Array<string | RawLocation> = [];
  let nodesVisited = 0;

  while (stack.length > 0 && nodesVisited < 128) {
    const entry = stack.pop();
    if (!entry || entry.depth > 16) {
      continue;
    }
    nodesVisited += 1;
    if (Array.isArray(entry.value)) {
      const array = entry.value as unknown[];
      for (let index = array.length - 1; index >= 0; index -= 1) {
        const child = array[index];
        if (
          typeof child === "string" ||
          (typeof child === "object" && child !== null)
        ) {
          stack.push({ value: child, depth: entry.depth + 1 });
        }
      }
      continue;
    }

    const text = stringValue(entry.value);
    if (text) {
      locations.push(text);
      continue;
    }
    const record = recordValue(entry.value);
    if (!record) {
      continue;
    }
    const address = recordValue(record["address"]) ?? record;
    const location = locationInput({
      raw: stringField(record, "name"),
      address: stringField(address, "streetAddress"),
      city: stringField(address, "addressLocality"),
      region: stringField(address, "addressRegion"),
      postalCode: stringField(address, "postalCode"),
      country: stringField(address, "addressCountry"),
    });
    if (location) {
      locations.push(location);
    }
  }

  if (locations.length === 0) {
    return null;
  }
  if (locations.length === 1) {
    return locations[0] ?? null;
  }
  return locations
    .map((location) =>
      typeof location === "string"
        ? location
        : [
            location.address,
            location.city,
            location.region,
            location.postalCode,
          ]
            .filter(
              (part): part is string => part !== null && part !== undefined,
            )
            .join(", "),
    )
    .join("; ");
}

function identifierValue(value: unknown): string | null {
  const text = stringValue(value);
  if (text) {
    return text;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  const record = recordValue(value);
  return stringField(record, "value", "name");
}

function numberField(
  record: JsonRecord | null,
  ...keys: string[]
): number | null {
  for (const key of keys) {
    const value = record?.[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

function salaryPeriod(value: unknown): RawCompensation["period"] {
  const text = stringValue(value)?.toLowerCase() ?? "";
  if (text.includes("hour")) {
    return "hour";
  }
  if (text.includes("day")) {
    return "day";
  }
  if (text.includes("week")) {
    return "week";
  }
  if (text.includes("month")) {
    return "month";
  }
  if (text.includes("semester")) {
    return "semester";
  }
  if (text.includes("year") || text.includes("annual")) {
    return "year";
  }
  return "unknown";
}

function jsonLdPay(value: unknown): RawCompensation | string | null {
  const text = stringValue(value);
  if (text) {
    return text;
  }
  const salary = recordValue(value);
  if (!salary) {
    return null;
  }
  const salaryValue = recordValue(salary["value"]) ?? salary;
  const min = numberField(salaryValue, "minValue", "minimumValue");
  const max = numberField(salaryValue, "maxValue", "maximumValue");
  const amount = numberField(salaryValue, "value", "amount");
  if (min === null && max === null && amount === null) {
    return null;
  }
  return {
    min,
    max,
    amount,
    currency:
      stringField(salary, "currency") ?? stringField(salaryValue, "currency"),
    period: salaryPeriod(salaryValue["unitText"] ?? salary["unitText"]),
    provenance: "disclosed",
  };
}

function opportunityKindFromEmployment(
  type: ReturnType<typeof employmentTypeFromText>,
): RawJobPosting["opportunityKind"] {
  switch (type) {
    case "internship":
      return "internship";
    case "contract":
      return "contract";
    case "temporary":
    case "seasonal":
      return "temporary";
    default:
      return "job";
  }
}

function jsonLdJobPosting(
  record: JsonRecord,
  pageUrl: string,
  source: RawJobSource,
  options: JsonLdExtractionOptions,
): RawJobPosting | null {
  const sourceUrl = stringField(record, "url");
  const url = sourceUrl
    ? canonicalUrl(sourceUrl, pageUrl)
    : canonicalUrl(pageUrl);
  const externalId =
    identifierValue(record["identifier"]) ?? externalIdFromUrl(url);
  const hiringOrganization = record["hiringOrganization"];
  const organizationRecord = recordValue(hiringOrganization);
  const organization =
    stringField(organizationRecord, "name", "legalName") ??
    stringValue(hiringOrganization);
  const configuredOrganization = options.organization ?? source.organization;
  if (
    organization &&
    configuredOrganization &&
    !organizationMatches(
      organization,
      configuredOrganization,
      options.organizationAliases,
    )
  ) {
    const mismatch = new CollectorError(
      `JSON-LD hiringOrganization "${organization}" does not match configured organization "${configuredOrganization}"`,
      "organization_mismatch",
    );
    if (options.organizationMismatchAction !== "quarantine") {
      throw mismatch;
    }
    return null;
  }
  const location = jsonLdLocation(record["jobLocation"]);
  const remote =
    stringValue(record["jobLocationType"])?.toLowerCase() === "telecommute";
  const applicantRequirement = recordValue(
    record["applicantLocationRequirements"],
  );
  const locationRequirements =
    applicantRequirement &&
    stringValue(applicantRequirement["@type"])?.toLowerCase() === "country"
      ? { country: stringField(applicantRequirement, "name") }
      : jsonLdLocation(record["applicantLocationRequirements"]);
  const effectiveLocation = location ?? locationRequirements;
  const employmentTypeText = Array.isArray(record["employmentType"])
    ? record["employmentType"]
        .filter((value): value is string => typeof value === "string")
        .join(", ")
    : record["employmentType"];
  const employmentType = employmentTypeFromText(employmentTypeText);
  const itemSource =
    source.organization || !organization ? source : { ...source, organization };
  const image = safeImageReference(
    record["image"] ?? record["imageUrl"],
    url ?? pageUrl,
    pageUrl,
  );

  return {
    source: itemSource,
    externalId,
    title: stringField(record, "title"),
    employer: organization,
    url,
    applicationUrl: url,
    image,
    description: stringField(record, "description"),
    location: effectiveLocation,
    pay: jsonLdPay(record["baseSalary"]) ?? jsonLdPay(record["salary"]),
    opportunityKind:
      options.opportunityKind ?? opportunityKindFromEmployment(employmentType),
    sector: itemSource.sector,
    sourceTier: itemSource.sourceTier,
    workMode: remote ? "remote" : workModeFromText(effectiveLocation),
    employmentType,
    postedAt: stringField(record, "datePosted"),
    deadline: stringField(record, "validThrough"),
    freshness: options.freshness,
  };
}

function extractJsonLdJobPostingsWithEvidence(
  html: string,
  pageUrl: string,
  options: JsonLdExtractionOptions = {},
): { jobs: RawJobPosting[]; truncated: boolean } {
  const canonicalPageUrl = canonicalUrl(pageUrl);
  if (!canonicalPageUrl) {
    throw new CollectorError(
      `JSON-LD page URL is unsafe or invalid: ${pageUrl}`,
      "invalid_url",
    );
  }
  const source = buildSource(
    options,
    `jsonld:${externalIdFromUrl(canonicalPageUrl) ?? "page"}`,
    stringValue(options.source?.sourceUrl) ??
      stringValue(options.sourceUrl) ??
      canonicalPageUrl,
    "JSON-LD JobPosting",
  );
  const nodes: JsonRecord[] = [];
  const maxDepth = boundedTraversalLimit(
    options.maxDepth,
    DEFAULT_MAX_JSONLD_DEPTH,
    64,
  );
  const maxNodes = boundedTraversalLimit(
    options.maxNodes,
    DEFAULT_MAX_JSONLD_NODES,
    10_000,
  );
  let remainingNodes = maxNodes;
  let truncated = false;
  for (const payload of parseJsonScriptPayloads(html)) {
    const traversal = collectJobPostingNodes(
      payload,
      nodes,
      maxDepth,
      remainingNodes,
    );
    remainingNodes = Math.max(0, remainingNodes - traversal.nodesVisited);
    if (traversal.truncated || remainingNodes === 0) {
      truncated = traversal.truncated || remainingNodes === 0;
      break;
    }
  }
  return {
    jobs: nodes
      .map((node) => jsonLdJobPosting(node, canonicalPageUrl, source, options))
      .filter((posting): posting is RawJobPosting => posting !== null),
    truncated,
  };
}

export function extractJsonLdJobPostings(
  html: string,
  pageUrl: string,
  options: JsonLdExtractionOptions = {},
): RawJobPosting[] {
  return extractJsonLdJobPostingsWithEvidence(html, pageUrl, options).jobs;
}

export async function collectJsonLdJobsResult(
  config: JsonLdCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  try {
    const response = await fetchTextWithStatus(config.url, {
      ...options,
      ...hostPolicyForUrl(config.url),
      headers: {
        Accept: "text/html, application/xhtml+xml",
        ...options.headers,
      },
    });
    pagesFetched = 1;
    httpStatus = response.status;
    const extraction = extractJsonLdJobPostingsWithEvidence(
      response.text,
      config.url,
      config,
    );
    const failures = extraction.truncated
      ? [
          {
            kind: "listing" as const,
            code: "truncated" as const,
            message: "JSON-LD traversal limits were reached",
            httpStatus,
            url: canonicalUrl(config.url),
            externalId: null,
          },
        ]
      : [];
    return collectorResult(
      extraction.jobs,
      pagesFetched,
      httpStatus,
      [],
      failures,
      extraction.truncated,
    );
  } catch (error) {
    const kind =
      error instanceof CollectorError && error.code === "organization_mismatch"
        ? "organization"
        : "listing";
    return collectorResult(
      [],
      pagesFetched,
      httpStatus,
      [],
      [collectorFailure(error, kind, canonicalUrl(config.url))],
    );
  }
}

export async function collectJsonLdJobs(
  config: JsonLdCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorJobArray> {
  return collectorJobsWithEvidence(
    await collectJsonLdJobsResult(config, options),
  );
}

export const collectJsonLd = collectJsonLdJobs;
export const collectJsonLdResult = collectJsonLdJobsResult;
export const extractJsonLd = extractJsonLdJobPostings;

import type { RawJobPosting } from "../types";

import {
  arrayValue,
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorJobsWithEvidence,
  collectorResult,
  employmentTypeFromText,
  externalIdFromUrl,
  fetchJson,
  fetchJsonWithStatus,
  hostPolicyForUrl,
  recordValue,
  safeImageReference,
  stringField,
  stringValue,
  workModeFromText,
} from "./http";
import {
  DEFAULT_MAX_PAGES,
  type CollectorFailure,
  type CollectorJobArray,
  type CollectorFetchOptions,
  type CollectorResult,
  type LeverCollectorConfig,
} from "./types";

function trimEndSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function leverPostingsEndpoint(config: LeverCollectorConfig): string {
  const base = trimEndSlash(
    config.apiBaseUrl ?? "https://api.lever.co/v0/postings",
  );
  return base.endsWith(`/${config.companySlug}`)
    ? base
    : `${base}/${encodeURIComponent(config.companySlug)}`;
}

function leverListUrl(
  config: LeverCollectorConfig,
  skip: number,
  limit: number,
): string {
  return `${leverPostingsEndpoint(config)}?mode=json&limit=${limit}&skip=${skip}`;
}

function leverDetailUrl(config: LeverCollectorConfig, id: string): string {
  return `${leverPostingsEndpoint(config)}/${encodeURIComponent(id)}?mode=json`;
}

function leverExternalId(
  posting: Record<string, unknown>,
  fallbackUrl: string | null,
): string | null {
  return stringValue(posting["id"]) ?? externalIdFromUrl(fallbackUrl);
}

function leverCategories(
  posting: Record<string, unknown>,
): Record<string, unknown> | null {
  return recordValue(posting["categories"]);
}

function leverLocation(posting: Record<string, unknown>): string | null {
  const categories = leverCategories(posting);
  return (
    stringField(categories, "location") ?? stringField(posting, "location")
  );
}

function timestampValue(value: unknown): string | null {
  const text = stringValue(value);
  if (text) {
    return text;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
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

function leverRawPosting(
  config: LeverCollectorConfig,
  source: ReturnType<typeof buildSource>,
  posting: Record<string, unknown>,
): RawJobPosting {
  const hostedUrl = canonicalUrl(stringField(posting, "hostedUrl", "url"));
  const externalId = leverExternalId(posting, hostedUrl);
  const location = leverLocation(posting);
  const workplaceType = stringField(posting, "workplaceType", "workplace_type");
  const categories = leverCategories(posting);
  const commitment = stringField(categories, "commitment");
  const type = employmentTypeFromText(commitment);
  const image = safeImageReference(
    posting["image"] ?? posting["imageUrl"] ?? posting["logo"],
    hostedUrl ?? source.sourceUrl ?? undefined,
    source.sourceUrl,
  );

  return {
    source,
    externalId,
    title: stringField(posting, "text", "title", "name"),
    employer: source.organization ?? null,
    url: hostedUrl,
    applicationUrl: hostedUrl,
    image,
    description: stringField(posting, "descriptionPlain", "description"),
    location,
    pay: stringField(posting, "salaryDescription", "salaryRange", "pay"),
    opportunityKind:
      config.opportunityKind ?? opportunityKindFromEmployment(type),
    sector: source.sector,
    sourceTier: source.sourceTier,
    workMode: workModeFromText(workplaceType) ?? workModeFromText(location),
    employmentType: type,
    postedAt: timestampValue(posting["createdAt"] ?? posting["created_at"]),
    deadline: stringField(posting, "validThrough", "valid_through"),
  };
}

async function fetchLeverDetail(
  config: LeverCollectorConfig,
  id: string,
  options: CollectorFetchOptions,
): Promise<Record<string, unknown> | null> {
  const payload = await fetchJson<unknown>(leverDetailUrl(config, id), {
    ...options,
    ...hostPolicyForUrl(leverDetailUrl(config, id)),
    headers: {
      Accept: "application/json",
      ...options.headers,
    },
  });
  return recordValue(payload);
}

export async function collectLeverJobsResult(
  config: LeverCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const sourceUrl =
    stringValue(config.source?.sourceUrl) ??
    stringValue(config.sourceUrl) ??
    leverPostingsEndpoint(config);
  const source = buildSource(
    config,
    `lever:${config.companySlug}`,
    sourceUrl,
    "Lever postings API",
  );
  const pageSize = boundedInteger(config.pageSize, 100, 100);
  const maxPages = boundedInteger(config.maxPages, DEFAULT_MAX_PAGES, 25);
  const maxJobs = boundedInteger(config.maxJobs, pageSize * maxPages, 1000);
  const includeDetails = config.includeDetails ?? false;
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const detailFailures: CollectorFailure[] = [];
  const failures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let skip = 0;

  for (let page = 0; page < maxPages && jobs.length < maxJobs; page += 1) {
    let payload: unknown;
    try {
      const response = await fetchJsonWithStatus<unknown>(
        leverListUrl(config, skip, pageSize),
        {
          ...options,
          ...hostPolicyForUrl(leverListUrl(config, skip, pageSize)),
          headers: {
            Accept: "application/json",
            ...options.headers,
          },
        },
      );
      payload = response.data;
      httpStatus = response.status;
      pagesFetched += 1;
    } catch (error) {
      failures.push(
        collectorFailure(
          error,
          "listing",
          canonicalUrl(leverListUrl(config, skip, pageSize)),
        ),
      );
      break;
    }
    const rows = arrayValue(payload)
      .map(recordValue)
      .filter(
        (posting): posting is Record<string, unknown> => posting !== null,
      );
    if (rows.length === 0) {
      break;
    }

    for (const row of rows) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const rowUrl = canonicalUrl(stringField(row, "hostedUrl", "url"));
      const id = leverExternalId(row, rowUrl);
      if (!id || seenIds.has(id)) {
        continue;
      }
      seenIds.add(id);
      let detail = row;
      if (includeDetails) {
        try {
          const fetchedDetail = await fetchLeverDetail(config, id, options);
          detail = fetchedDetail ? { ...row, ...fetchedDetail } : row;
        } catch (error) {
          const failure = collectorFailure(
            error,
            "detail",
            canonicalUrl(leverDetailUrl(config, id)),
            id,
          );
          detailFailures.push({ ...failure, kind: "detail" });
          detail = row;
        }
      }
      jobs.push(leverRawPosting(config, source, detail));
    }

    skip += pageSize;
    if (rows.length < pageSize) {
      break;
    }
  }

  return collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
  );
}

export async function collectLeverJobs(
  config: LeverCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorJobArray> {
  return collectorJobsWithEvidence(
    await collectLeverJobsResult(config, options),
  );
}

export const collectLever = collectLeverJobs;
export const collectLeverResult = collectLeverJobsResult;
export const leverPostingsApiUrl = leverListUrl;
export const leverPostingDetailApiUrl = leverDetailUrl;

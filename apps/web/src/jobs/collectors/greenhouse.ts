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
  locationInput,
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
  type GreenhouseCollectorConfig,
} from "./types";

function trimEndSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function greenhouseJobsEndpoint(config: GreenhouseCollectorConfig): string {
  const base = trimEndSlash(
    config.apiBaseUrl ?? "https://boards-api.greenhouse.io/v1/boards",
  );
  const boardRoot = base.endsWith("/jobs")
    ? base
    : `${base}/${encodeURIComponent(config.boardToken)}/jobs`;
  return boardRoot;
}

function greenhouseListUrl(
  config: GreenhouseCollectorConfig,
  page: number,
): string {
  return `${greenhouseJobsEndpoint(config)}?content=true&page=${page}`;
}

function greenhouseDetailUrl(
  config: GreenhouseCollectorConfig,
  id: string,
): string {
  return `${greenhouseJobsEndpoint(config)}/${encodeURIComponent(id)}?content=true`;
}

function greenhouseExternalId(
  job: Record<string, unknown>,
  fallbackUrl: string | null,
): string | null {
  const id =
    stringValue(job["id"]) ??
    (typeof job["id"] === "number" && Number.isFinite(job["id"])
      ? String(job["id"])
      : null) ??
    stringValue(job["internal_job_id"]) ??
    (typeof job["internal_job_id"] === "number" &&
    Number.isFinite(job["internal_job_id"])
      ? String(job["internal_job_id"])
      : null);
  return id ?? externalIdFromUrl(fallbackUrl);
}

function greenhouseLocation(
  job: Record<string, unknown>,
): string | ReturnType<typeof locationInput> {
  const location = recordValue(job["location"]);
  const locationName = stringField(location, "name", "display_name");
  if (locationName) {
    return locationName;
  }

  const offices = arrayValue(job["offices"]);
  const officeName = offices
    .map((office) => stringField(recordValue(office), "name"))
    .find((name): name is string => name !== null);
  return officeName ?? locationInput(job["location"]);
}

function greenhouseRawPosting(
  config: GreenhouseCollectorConfig,
  source: ReturnType<typeof buildSource>,
  job: Record<string, unknown>,
): RawJobPosting {
  const absoluteUrl = canonicalUrl(stringField(job, "absolute_url", "url"));
  const externalId = greenhouseExternalId(job, absoluteUrl);
  const url =
    absoluteUrl ??
    (externalId
      ? canonicalUrl(
          `https://job-boards.greenhouse.io/${config.boardToken}/jobs/${externalId}`,
        )
      : null);
  const location = greenhouseLocation(job);
  const image = safeImageReference(
    job["image"] ?? job["imageUrl"] ?? job["logo"],
    url ?? source.sourceUrl ?? undefined,
    source.sourceUrl,
  );
  const typeText = stringField(
    job,
    "employment_type",
    "employmentType",
    "commitment",
  );
  const employmentType = employmentTypeFromText(typeText);

  return {
    source,
    externalId,
    title: stringField(job, "title", "name"),
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    image,
    description: stringField(job, "content", "description"),
    location,
    pay: stringField(job, "pay", "salary", "salary_range", "compensation"),
    opportunityKind:
      config.opportunityKind ??
      (employmentType === "internship" ? "internship" : "job"),
    sector: source.sector,
    sourceTier: source.sourceTier,
    workMode: workModeFromText(location),
    employmentType,
    postedAt: stringField(job, "first_published", "date_posted"),
    deadline: stringField(job, "valid_through", "close_date"),
  };
}

async function fetchGreenhouseDetail(
  config: GreenhouseCollectorConfig,
  id: string,
  options: CollectorFetchOptions,
): Promise<Record<string, unknown> | null> {
  const payload = await fetchJson<unknown>(greenhouseDetailUrl(config, id), {
    ...options,
    ...hostPolicyForUrl(greenhouseDetailUrl(config, id)),
    headers: {
      Accept: "application/json",
      ...options.headers,
    },
  });
  return recordValue(payload);
}

export async function collectGreenhouseJobsResult(
  config: GreenhouseCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const sourceUrl =
    stringValue(config.source?.sourceUrl) ??
    stringValue(config.sourceUrl) ??
    greenhouseJobsEndpoint(config);
  const source = buildSource(
    config,
    `greenhouse:${config.boardToken}`,
    sourceUrl,
    "Greenhouse Job Board API",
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

  for (let page = 1; page <= maxPages && jobs.length < maxJobs; page += 1) {
    let payload: unknown;
    try {
      const response = await fetchJsonWithStatus<unknown>(
        greenhouseListUrl(config, page),
        {
          ...options,
          ...hostPolicyForUrl(greenhouseListUrl(config, page)),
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
          canonicalUrl(greenhouseListUrl(config, page)),
        ),
      );
      break;
    }
    const response = recordValue(payload);
    const rows = arrayValue(response?.["jobs"])
      .map(recordValue)
      .filter((job): job is Record<string, unknown> => job !== null);
    if (rows.length === 0) {
      break;
    }

    for (const row of rows) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const rowUrl = canonicalUrl(stringField(row, "absolute_url", "url"));
      const id = greenhouseExternalId(row, rowUrl);
      if (!id || seenIds.has(id)) {
        continue;
      }
      seenIds.add(id);
      let detail = row;
      if (includeDetails) {
        try {
          const fetchedDetail = await fetchGreenhouseDetail(
            config,
            id,
            options,
          );
          detail = fetchedDetail ? { ...row, ...fetchedDetail } : row;
        } catch (error) {
          const failure = collectorFailure(
            error,
            "detail",
            canonicalUrl(greenhouseDetailUrl(config, id)),
            id,
          );
          detailFailures.push({ ...failure, kind: "detail" });
          detail = row;
        }
      }
      jobs.push(greenhouseRawPosting(config, source, detail));
    }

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

export async function collectGreenhouseJobs(
  config: GreenhouseCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorJobArray> {
  return collectorJobsWithEvidence(
    await collectGreenhouseJobsResult(config, options),
  );
}

export const collectGreenhouse = collectGreenhouseJobs;
export const collectGreenhouseResult = collectGreenhouseJobsResult;
export const greenhouseJobsApiUrl = greenhouseListUrl;
export const greenhouseJobDetailApiUrl = greenhouseDetailUrl;

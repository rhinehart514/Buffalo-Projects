import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  arrayValue,
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  externalIdFromUrl,
  isGoneDetail,
  locationInput,
  recordValue,
  safeImageReference,
  stringField,
  stringValue,
  trimEndSlash,
  workModeFromText,
} from "./http";
import { type CollectorResult } from "./types";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  fetchJson,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

const greenhouseConfig = {
  boardToken: z.string(),
  apiBaseUrl: z.string().optional(),
  /** The board API returns every job in one response; this bounds the read. */
  maxJobs: count.optional(),
  includeDetails: z.boolean().optional(),
};

export type GreenhouseCollectorConfig = CollectorConfig<
  typeof greenhouseConfig
>;

export const greenhouseCollector = defineCollector({
  name: "greenhouse-board-api",
  config: greenhouseConfig,
  collect: collectGreenhouseJobsResult,
});

function greenhouseJobsEndpoint(config: GreenhouseCollectorConfig): string {
  const base = trimEndSlash(
    config.apiBaseUrl ?? "https://boards-api.greenhouse.io/v1/boards",
  );
  const boardRoot = base.endsWith("/jobs")
    ? base
    : `${base}/${encodeURIComponent(config.boardToken)}/jobs`;
  return boardRoot;
}

/** The board API ignores paging and returns every job with `meta.total`. */
function greenhouseListUrl(config: GreenhouseCollectorConfig): string {
  return `${greenhouseJobsEndpoint(config)}?content=true`;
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

/**
 * Custom fields a board publishes that name the employment type. The board
 * API has no employment-type field; employers add one as metadata
 * (TEGNA: "Employee Type: Full-time = 80-100hrs/bi-weekly").
 */
const EMPLOYMENT_TYPE_METADATA =
  /^(?:employee|employment|job|position|time)\s+type$/iu;

/** A single-value custom field a Greenhouse board publishes on a posting. */
export interface GreenhouseMetadataField {
  readonly name: string;
  readonly value: string;
}

/** The posting's single-value custom fields; list-valued ones are skipped. */
export function greenhouseMetadata(
  job: ReturnType<typeof recordValue>,
): GreenhouseMetadataField[] {
  return arrayValue(job?.["metadata"]).flatMap((entry) => {
    const field = recordValue(entry);
    const name = stringField(field, "name");
    const value = stringField(field, "value");
    return name && value ? [{ name: name.trim(), value }] : [];
  });
}

export function greenhouseMetadataEmploymentType(
  metadata: readonly GreenhouseMetadataField[],
): ReturnType<typeof employmentTypeFromText> {
  for (const field of metadata) {
    const type = EMPLOYMENT_TYPE_METADATA.test(field.name)
      ? employmentTypeFromText(field.value)
      : null;
    if (type) {
      return type;
    }
  }
  return null;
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
  const employmentType =
    employmentTypeFromText(
      stringField(job, "employment_type", "employmentType", "commitment"),
    ) ?? greenhouseMetadataEmploymentType(greenhouseMetadata(job));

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

/** A public Greenhouse posting URL: (job-)boards.greenhouse.io/<board>/jobs/<id>. */
const GREENHOUSE_POSTING_URL =
  /^https:\/\/(?:job-)?boards\.greenhouse\.io\/([^/?#]+)\/jobs\/(\d+)/u;

/**
 * One posting read through the board API, mapped as the collector maps it,
 * with every custom field the API returned so a reader can check fields the
 * mapping does not use. Null when the URL is not a Greenhouse posting; a
 * removed posting throws the API's HTTP 404.
 */
export async function fetchGreenhousePostingWithMetadata(
  url: string,
  options: CollectorFetchOptions = {},
): Promise<{
  posting: RawJobPosting;
  metadata: GreenhouseMetadataField[];
} | null> {
  const match = GREENHOUSE_POSTING_URL.exec(url);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  const config: GreenhouseCollectorConfig = { boardToken: match[1] };
  const source = buildSource(
    config,
    `greenhouse:${config.boardToken}`,
    greenhouseJobsEndpoint(config),
    "Greenhouse",
  );
  const record = (await fetchGreenhouseDetail(config, match[2], options)) ?? {};
  return {
    posting: greenhouseRawPosting(config, source, record),
    metadata: greenhouseMetadata(record),
  };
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
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const includeDetails = config.includeDetails ?? false;
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const detailFailures: CollectorFailure[] = [];
  const failures: CollectorFailure[] = [];
  const listUrl = greenhouseListUrl(config);
  let payload: unknown;
  let httpStatus: number;
  try {
    const response = await fetchJsonWithStatus<unknown>(listUrl, {
      ...options,
      ...hostPolicyForUrl(listUrl),
      headers: {
        Accept: "application/json",
        ...options.headers,
      },
    });
    payload = response.data;
    httpStatus = response.status;
  } catch (error) {
    failures.push(collectorFailure(error, "listing", canonicalUrl(listUrl)));
    return collectorResult([], 0, null, [], failures);
  }
  const response = recordValue(payload);
  const rows = arrayValue(response?.["jobs"])
    .map(recordValue)
    .filter((job): job is Record<string, unknown> => job !== null);
  const total = recordValue(response?.["meta"])?.["total"];
  const sourceTotal = Number.isInteger(total) ? Number(total) : null;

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
        const fetchedDetail = await fetchGreenhouseDetail(config, id, options);
        detail = fetchedDetail ? { ...row, ...fetchedDetail } : row;
      } catch (error) {
        const failure = collectorFailure(
          error,
          "detail",
          canonicalUrl(greenhouseDetailUrl(config, id)),
          id,
        );
        detailFailures.push({ ...failure, kind: "detail" });
        if (isGoneDetail(failure)) {
          continue;
        }
        detail = row;
      }
    }
    jobs.push(greenhouseRawPosting(config, source, detail));
  }

  const truncated = sourceTotal === null ? false : jobs.length < sourceTotal;
  if (sourceTotal === null) {
    failures.push({
      kind: "listing",
      code: "invalid_response",
      message: "Greenhouse board response omitted meta.total",
      httpStatus,
      url: canonicalUrl(listUrl),
      externalId: null,
    });
  } else if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `Greenhouse board listing stopped at ${jobs.length} of ${sourceTotal} jobs`,
      httpStatus,
      url: canonicalUrl(listUrl),
      externalId: null,
    });
  }
  const result = collectorResult(
    jobs,
    1,
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = { sourceTotal };
  return result;
}

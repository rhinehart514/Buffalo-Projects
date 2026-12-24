import { z } from "zod";

import type { RawCompensation, RawJobPosting } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import { opportunityKindFromEmployment } from "./employment";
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
  recordValue,
  safeImageReference,
  stringField,
  stringValue,
  trimEndSlash,
  workModeFromText,
} from "./http";
import { DEFAULT_MAX_PAGES, type CollectorResult } from "./types";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  fetchJson,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

const leverConfig = {
  companySlug: z.string(),
  /** Exact source location labels, ORed by the documented public API. */
  locationFilters: strings.optional(),
  apiBaseUrl: z.string().optional(),
  pageSize: count.optional(),
  maxPages: count.optional(),
  maxJobs: count.optional(),
  includeDetails: z.boolean().optional(),
};

export type LeverCollectorConfig = CollectorConfig<typeof leverConfig>;

export const leverCollector = defineCollector({
  name: "lever-postings-api",
  config: leverConfig,
  collect: collectLeverJobsResult,
});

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
  const query = new URLSearchParams({
    mode: "json",
    limit: String(limit),
    skip: String(skip),
  });
  for (const location of config.locationFilters ?? []) {
    query.append("location", location);
  }
  return `${leverPostingsEndpoint(config)}?${query}`;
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

/**
 * Lever's own salary range. It wins over `salaryDescription`, which is usually
 * fine print about how pay is set: reading that first showed no pay on 30
 * roles that state it (12/21).
 */
const salaryRangeSchema = z
  .object({
    min: z.number().positive().nullish().catch(null),
    max: z.number().positive().nullish().catch(null),
    currency: z.string().nullish(),
    /** "per-hour-wage", "per-year-salary"; "one-time" names no rate. */
    interval: z
      .string()
      .transform((value) => /^per-(\w+)-/u.exec(value)?.[1])
      .pipe(z.enum(["hour", "day", "week", "month", "year"])),
  })
  .refine(({ min, max }) => min || max)
  .transform(
    ({ interval, ...range }): RawCompensation => ({
      ...range,
      period: interval,
      provenance: "disclosed",
    }),
  );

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
    pay:
      salaryRangeSchema.safeParse(posting["salaryRange"]).data ??
      stringField(posting, "salaryDescription", "salaryRange", "pay"),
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
  let inventoryComplete = false;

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
      inventoryComplete = true;
      break;
    }

    const remainingCapacity = maxJobs - jobs.length;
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
          if (isGoneDetail(failure)) {
            continue;
          }
          detail = row;
        }
      }
      jobs.push(leverRawPosting(config, source, detail));
    }

    skip += pageSize;
    if (rows.length < pageSize && rows.length <= remainingCapacity) {
      inventoryComplete = true;
      break;
    }
  }

  return collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    !inventoryComplete,
  );
}

import { z } from "zod";

import type { RawJobPosting } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  locationInput,
  stringValue,
} from "./http";
import { type CollectorResult } from "./types";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

const findlyConfig = {
  /** Symphony Talent (Findly) Google-Jobs search endpoint. */
  apiUrl: z.string(),
  /** Google Talent company, e.g. `companies/e4ff9e54-…`. */
  companyName: z.string(),
  query: z.string().optional(),
  /** ATS portals the employer's public career site shows; others are internal. */
  atsPortalIds: strings,
  /** Keep only rows whose `primary_state` is one of these. */
  regions: strings.optional(),
  pageSize: count.optional(),
  maxPages: count.optional(),
};

export type FindlyCollectorConfig = CollectorConfig<typeof findlyConfig>;

export const findlyCollector = defineCollector({
  name: "findly-search-api",
  config: findlyConfig,
  collect: collectFindlyJobsResult,
});

const findlyJobSchema = z.object({
  id: z.union([z.number(), z.string()]),
  ref: z.string().nullish(),
  ats_portalid: z.string().nullish(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  url: z.string().nullish(),
  primary_address: z.string().nullish(),
  primary_city: z.string().nullish(),
  primary_state: z.string().nullish(),
  primary_zip: z.string().nullish(),
  primary_country: z.string().nullish(),
  job_type: z.string().nullish(),
  open_date: z.string().nullish(),
});
type FindlyJob = z.infer<typeof findlyJobSchema>;
const searchSchema = z.object({
  searchResults: z.array(z.object({ job: z.unknown() })).nullish(),
  totalHits: z.number().int().nonnegative(),
  nextPageToken: z.string().nullish(),
});

function findlyPosting(
  config: FindlyCollectorConfig,
  source: ReturnType<typeof buildSource>,
  job: FindlyJob,
): RawJobPosting {
  const url = canonicalUrl(job.url);
  const employmentType = employmentTypeFromText(job.job_type);
  return {
    source,
    externalId: stringValue(job.ref) ?? String(job.id),
    title: stringValue(job.title),
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    description: stringValue(job.description),
    location: locationInput({
      address: job.primary_address,
      city: job.primary_city,
      region: job.primary_state,
      postalCode: job.primary_zip,
      country: job.primary_country,
    }),
    opportunityKind:
      config.opportunityKind ?? opportunityKindFromEmployment(employmentType),
    sector: source.sector,
    sourceTier: source.sourceTier,
    employmentType,
    // Zone-less local time; passed through rather than assigned a zone.
    postedAt: stringValue(job.open_date),
  };
}

/**
 * Symphony Talent (Findly) career sites such as careers.delawarenorth.com
 * search a Google Talent index of the employer's iCIMS requisitions. The iCIMS
 * portals themselves disallow crawling, so this reads the same public search
 * the career site uses: `nextPageToken` pages until the token runs out, and
 * the rows read must cover `totalHits`. Rows from portals the career site
 * hides (internal postings) or outside `regions` are counted, not kept. The
 * listing already carries the full description; `close_date` is a far-future
 * placeholder, so no deadline is taken.
 */
export async function collectFindlyJobsResult(
  config: FindlyCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const source = buildSource(
    config,
    `findly:${config.companyName}`,
    config.apiUrl,
    "Findly career site",
  );
  const pageSize = boundedInteger(config.pageSize, 100, 100);
  const maxPages = boundedInteger(config.maxPages, 20, 50);
  const portals = new Set(config.atsPortalIds);
  const regions = config.regions ? new Set(config.regions) : null;
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const failures: CollectorFailure[] = [];
  let outOfScopeCount = 0;
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let pageToken: string | null = null;

  do {
    const params = new URLSearchParams({
      pageSize: String(pageSize),
      offset: "0",
      companyName: config.companyName,
      query: config.query ?? "",
    });
    if (pageToken) {
      params.set("pageToken", pageToken);
    }
    const pageUrl = `${config.apiUrl}?${params}`;
    let rows: { job: unknown }[];
    try {
      const response = await fetchJsonWithStatus<unknown>(pageUrl, {
        ...options,
        ...hostPolicyForUrl(pageUrl),
        headers: { Accept: "application/json", ...options.headers },
      });
      httpStatus = response.status;
      pagesFetched += 1;
      const parsed = searchSchema.safeParse(response.data);
      if (!parsed.success) {
        throw new CollectorError(
          "Findly search response omitted totalHits",
          "invalid_response",
          response.status,
        );
      }
      sourceTotal ??= parsed.data.totalHits;
      rows = parsed.data.searchResults ?? [];
      pageToken = stringValue(parsed.data.nextPageToken);
    } catch (error) {
      failures.push(
        collectorFailure(error, "listing", canonicalUrl(config.apiUrl)),
      );
      break;
    }

    // Rows that fail the schema are skipped and surface as a count shortfall.
    for (const row of rows) {
      const job = findlyJobSchema.safeParse(row.job);
      if (!job.success || seenIds.has(String(job.data.id))) {
        continue;
      }
      seenIds.add(String(job.data.id));
      if (
        !portals.has(job.data.ats_portalid ?? "") ||
        (regions && !regions.has(job.data.primary_state ?? ""))
      ) {
        outOfScopeCount += 1;
        continue;
      }
      jobs.push(findlyPosting(config, source, job.data));
    }
  } while (pageToken && pagesFetched < maxPages);

  const truncated =
    failures.length === 0 &&
    sourceTotal !== null &&
    (pageToken !== null || seenIds.size < sourceTotal);
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `Findly search stopped at ${seenIds.size} of ${sourceTotal} jobs`,
      httpStatus,
      url: canonicalUrl(config.apiUrl),
      externalId: null,
    });
  }
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    [],
    failures,
    truncated,
  );
  result.evidence = { sourceTotal, outOfScopeCount };
  return result;
}

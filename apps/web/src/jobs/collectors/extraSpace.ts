import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, defineCollector } from "./adapter";
import {
  buildSource,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
} from "./http";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const extraSpaceConfig = {
  siteUrl: z.string(),
};

export type ExtraSpaceCollectorConfig = CollectorConfig<
  typeof extraSpaceConfig
>;

export const extraSpaceCollector = defineCollector({
  name: "extra-space-careers",
  config: extraSpaceConfig,
  collect: collectExtraSpaceJobsResult,
});

const listing = z.object({
  requisitionId: z.string().min(1),
  title: z.string().min(1),
  location: z.string(),
  employmentType: z.string().nullish(),
  datePosted: z.string().nullish(),
});
const inventory = z.object({
  page: z.number().int(),
  totalCount: z.number().int().nonnegative(),
  results: z.array(listing),
});
const detail = z.object({
  result: z.object({
    applyUrl: z
      .string()
      .startsWith("https://extraspace.wd5.myworkdayjobs.com/ESS_External/job/"),
    client: z.literal("Extra Space Storage"),
    requisitionId: z.string(),
    description: z.string(),
    salaryMin: z.number().nullish(),
    salaryMax: z.number().nullish(),
    salRateType: z.string().nullish(),
  }),
});

/** The public Job Query API documented at careers.extraspace.com/llms.txt.
 * Its location search can return the full national inventory. */
export async function collectExtraSpaceJobsResult(
  config: ExtraSpaceCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const endpoint = new URL("/api/mcp/jobs", config.siteUrl).href;
  const request = { ...options, ...hostPolicyForUrl(endpoint) };
  const source = buildSource(
    config,
    "extra-space-storage",
    config.siteUrl,
    "Extra Space Storage careers",
  );
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const details: CollectorFailure[] = [];
  const seen = new Set<string>();
  let total: number | null = null;
  let pages = 0;
  let outside = 0;
  let status: number | null = null;
  for (let page = 1; page <= 20; page++) {
    const url = endpoint + "?tool=search_jobs&page=" + page + "&pageSize=100";
    try {
      const response = await fetchJsonWithStatus<unknown>(url, request);
      status = response.status;
      pages++;
      const data = inventory.parse(response.data);
      total ??= data.totalCount;
      if (data.page !== page || data.totalCount !== total) {
        break;
      }
      const before = seen.size;
      for (const row of data.results) {
        const id = row.requisitionId;
        if (seen.has(id)) {
          continue;
        }
        seen.add(id);
        if (!isWnyLocationText(row.location)) {
          outside++;
          continue;
        }
        const detailUrl =
          endpoint + "?tool=get_job&jobId=" + encodeURIComponent(id);
        try {
          const response = await fetchJsonWithStatus<unknown>(
            detailUrl,
            request,
          );
          pages++;
          const { result } = detail.parse(response.data);
          if (result.requisitionId !== id) {
            throw new CollectorError(
              "Extra Space requisition mismatch",
              "invalid_response",
            );
          }
          const period =
            result.salRateType === "HOUR"
              ? "hour"
              : result.salRateType === "YEAR"
                ? "year"
                : null;
          jobs.push({
            source,
            externalId: id,
            employer: result.client,
            title: row.title,
            location: row.location,
            postedAt: row.datePosted,
            description: result.description,
            employmentType: employmentTypeFromText(row.employmentType),
            opportunityKind: "job",
            url: result.applyUrl,
            applicationUrl: result.applyUrl,
            pay:
              period && result.salaryMin && result.salaryMax
                ? {
                    min: result.salaryMin,
                    max: result.salaryMax,
                    period,
                    currency: "USD",
                    provenance: "disclosed",
                  }
                : null,
          });
        } catch (error) {
          details.push(collectorFailure(error, "detail", detailUrl, id));
        }
      }
      if (seen.size >= total || before === seen.size) {
        break;
      }
    } catch (error) {
      failures.push(collectorFailure(error, "listing", url));
      break;
    }
  }
  const truncated = total !== null && seen.size !== total;
  if (truncated) {
    failures.push(
      collectorFailure(
        new CollectorError(
          `Extra Space listed ${seen.size} of ${total} jobs`,
          "truncated",
        ),
        "listing",
        endpoint,
      ),
    );
  }
  return {
    ...collectorResult(jobs, pages, status, details, failures, truncated),
    evidence: { sourceTotal: total, outOfScopeCount: outside },
  };
}

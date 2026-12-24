import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, defineCollector } from "./adapter";
import { buildSource, collectorFailure, collectorResult } from "./http";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const directEmployersConfig = {
  siteUrl: z.string(),
  company: z.string(),
};

export type DirectEmployersCollectorConfig = CollectorConfig<
  typeof directEmployersConfig
>;

export const directEmployersCollector = defineCollector({
  name: "direct-employers",
  config: directEmployersConfig,
  collect: collectDirectEmployersJobsResult,
  syndicated: true,
});

const searchPage = z.object({
  pagination: z.object({
    page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    has_more_pages: z.boolean(),
  }),
  jobs: z.array(
    z.object({
      guid: z.string().regex(/^[A-F0-9]{32}$/u),
      reqid: z.string().trim().min(1),
      company_member: z.literal(true),
      company_exact: z.string(),
      location_exact: z.string(),
      state_short: z.string(),
      title_exact: z.string().trim().min(1),
      title_slug: z.string().regex(/^[a-z0-9_-]+$/u),
      description: z.string().trim().min(1),
    }),
  ),
});

/** The job page is a JavaScript shell. It loads one public record by GUID
 * and only a populated deletion timestamp is evidence of closure. */
export async function directEmployersStatus(
  url: string,
  requisition: string | null,
  options: CollectorFetchOptions,
): Promise<"open" | "closed" | "unknown" | null> {
  const { hostname, pathname } = new URL(url);
  const ryder = hostname === "jobs.ryder.com";
  if (
    !ryder &&
    hostname !== "dejobs.org" &&
    !hostname.endsWith(".dejobs.org")
  ) {
    return null;
  }
  const guid = /\/([A-F0-9]{32})\/job\/?$/u.exec(pathname)?.[1];
  if (!guid) {
    return null;
  }
  const folder = ryder ? "jobs-ryder-com/data" : "ALL_JOBS";
  const detail =
    "https://microsites.dejobs.org/" + folder + "/" + guid + ".json";
  const { data } = await fetchJsonWithStatus<unknown>(detail, {
    ...options,
    ...hostPolicyForUrl(detail),
  });
  const record = detailRecord.safeParse(data);
  if (
    !record.success ||
    record.data.guid !== guid ||
    record.data.reqid !== requisition
  ) {
    return "unknown";
  }
  if (record.data.deleted_at?.trim()) {
    return "closed";
  }
  return record.data.title?.trim() ? "open" : "unknown";
}

const detailRecord = z.object({
  guid: z.string(),
  reqid: z.string(),
  title: z.string().optional(),
  deleted_at: z.string().nullish(),
});

/** DirectEmployers' public New York results carry full descriptions. Each
 * location has a GUID, but only the employer requisition identifies a job.
 * date_new dates the syndication, so leave the employer posting date blank. */
export async function collectDirectEmployersJobsResult(
  config: DirectEmployersCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const { siteUrl, company } = config;
  const source = buildSource(
    config,
    "direct-employers:" + company,
    siteUrl,
    "DirectEmployers",
  );
  const request = { ...options, ...hostPolicyForUrl(siteUrl) };
  const jobs = new Map<string, RawJobPosting & { location: string }>();
  const seen = new Set<string>();
  const failures: CollectorFailure[] = [];
  let total: number | null = null;
  let outside = 0;
  let pages = 0;
  let status: number | null = null;
  let complete = false;
  for (let page = 1; page <= 100; page++) {
    const url = new URL("/api/v1/solr/search", siteUrl);
    url.searchParams.set("location", "New York");
    if (url.hostname === "dejobs.org") {
      url.searchParams.set("company", company);
    }
    url.searchParams.set("page", String(page));
    try {
      const response = await fetchJsonWithStatus<unknown>(url.href, request);
      status = response.status;
      pages++;
      const parsed = searchPage.safeParse(response.data);
      if (!parsed.success) {
        throw new CollectorError(
          "Invalid DirectEmployers result at " +
            parsed.error.issues[0]?.path.join("."),
          "invalid_response",
        );
      }
      const { pagination, jobs: rows } = parsed.data;
      total ??= pagination.total;
      if (
        pagination.page !== page ||
        pagination.total !== total ||
        (!rows.length && pagination.has_more_pages)
      ) {
        break;
      }
      for (const row of rows) {
        if (row.company_exact !== company || seen.has(row.guid)) {
          throw new CollectorError(
            "Unexpected employer or repeated DirectEmployers posting",
            "invalid_response",
          );
        }
        seen.add(row.guid);
        const place = row.location_exact;
        if (row.state_short !== "NY" || !isWnyLocationText(place)) {
          outside++;
          continue;
        }
        const existing = jobs.get(row.reqid);
        if (existing) {
          if (!existing.location.split("; ").includes(place)) {
            existing.location += "; " + place;
          }
          continue;
        }
        const location = place.toLowerCase().replace(/[^a-z0-9]+/gu, "-");
        const link = new URL(
          "/" + location + "/" + row.title_slug + "/" + row.guid + "/job/",
          siteUrl,
        ).href;
        jobs.set(row.reqid, {
          source,
          externalId: row.reqid,
          employer: source.organization,
          title: row.title_exact,
          description: row.description,
          location: place,
          opportunityKind: "job",
          url: link,
          applicationUrl: link,
        });
      }
      if (!pagination.has_more_pages) {
        complete = seen.size === total;
        break;
      }
    } catch (error) {
      failures.push(collectorFailure(error, "listing", url.href));
      break;
    }
  }
  if (!complete && !failures.length) {
    failures.push(
      collectorFailure(
        new CollectorError(
          `DirectEmployers listed ${seen.size} of ${total} locations`,
          "truncated",
        ),
        "listing",
        siteUrl,
      ),
    );
  }
  return {
    ...collectorResult(
      [...jobs.values()],
      pages,
      status,
      [],
      failures,
      !complete,
    ),
    evidence: { sourceTotal: total, outOfScopeCount: outside },
  };
}

/**
 * Eightfold career sites on the employer's own domain
 * (jobs.northropgrumman.com): the JSON the site's search page calls.
 *
 * `/api/pcsx/search` lists ten postings a page around a place, within a
 * radius, with the total; `/api/pcsx/position_details` has one posting's
 * text. Both paths are named `Allow` in the sites' robots.txt. The posting's
 * `displayJobId` is the ATS requisition id (R10255893), so a source that used
 * to read the same employer's Workday board keeps its job ids.
 */
import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import { parsedJson } from "./embeddedJson";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
  workModeFromText,
} from "./http";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const eightfoldConfig = {
  /** The career site origin, e.g. `https://jobs.northropgrumman.com`. */
  siteUrl: z.string(),
  /** The tenant's Eightfold domain, e.g. `ngc.com`. */
  domain: z.string(),
  /** The place the search centers on, as the site's search box takes it. */
  location: z.string(),
  /** Search radius in kilometers; the site offers 8, 16, 40, 80 and 160. */
  distanceKm: z.number().positive().optional(),
  maxPages: count.optional(),
};

export type EightfoldCollectorConfig = CollectorConfig<typeof eightfoldConfig>;

export const eightfoldCollector = defineCollector({
  name: "eightfold-career-site",
  config: eightfoldConfig,
  collect: collectEightfoldJobsResult,
});

const text = z.string().trim().nullish().catch(null);

const positionSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  displayJobId: z.string().min(1),
  name: text,
  standardizedLocations: z.array(z.string()).catch([]),
  locations: z.array(z.string()).catch([]),
  workLocationOption: text,
  postedTs: z.number().nullish().catch(null),
  publicUrl: text,
  positionUrl: text,
});
type EightfoldPosition = z.infer<typeof positionSchema>;

const searchSchema = z.object({
  data: z.object({
    count: z.number().int().nonnegative(),
    positions: z.array(z.unknown()),
  }),
});

const detailSchema = z.object({
  data: z.object({
    displayJobId: z.string().min(1),
    name: text,
    jobDescription: text,
    publicUrl: text,
  }),
});

/** The first WNY place a position names ("Buffalo, NY, US"), else null. */
export function eightfoldWnyLocation(
  position: EightfoldPosition,
): string | null {
  return position.standardizedLocations.find(isWnyLocationText) ?? null;
}

/** One search page: the total and the positions it lists. */
export function eightfoldSearchPage(body: string): {
  total: number;
  positions: EightfoldPosition[];
} {
  const parsed = parsedJson(body, searchSchema);
  if (!parsed) {
    throw new CollectorError(
      "Eightfold search answered without data.positions",
      "invalid_response",
    );
  }
  return {
    total: parsed.data.count,
    positions: parsed.data.positions.flatMap((row) => {
      const position = positionSchema.safeParse(row);
      return position.success ? [position.data] : [];
    }),
  };
}

function postedDate(seconds: number | null | undefined): string | null {
  if (!seconds || !Number.isFinite(seconds)) {
    return null;
  }
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

export async function collectEightfoldJobsResult(
  config: EightfoldCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const site = new URL(config.siteUrl);
  if (site.protocol !== "https:") {
    throw new Error(`Invalid Eightfold site: ${config.siteUrl}`);
  }
  const origin = site.origin;
  const source = buildSource(
    config,
    `eightfold:${site.hostname}`,
    `${origin}/careers`,
    "Eightfold",
  );
  const request = {
    ...options,
    ...hostPolicyForUrl(origin),
    headers: { Accept: "application/json", ...options.headers },
  };
  const maxPages = boundedInteger(config.maxPages, 30, 100);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listed = new Map<string, EightfoldPosition>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let total: number | null = null;
  let truncated = false;

  // Postings at one distance rank equally and can trade places between page
  // reads; a pass that sees fewer than the total pages through once more.
  listing: for (let pass = 0; pass < 2; pass += 1) {
    let start = 0;
    for (let page = 0; page < maxPages; page += 1) {
      const params = new URLSearchParams({
        domain: config.domain,
        query: "",
        location: config.location,
        start: String(start),
        sort_by: "distance",
        filter_distance: String(config.distanceKm ?? 160),
        filter_include_remote: "0",
      });
      const url = `${origin}/api/pcsx/search?${params.toString()}`;
      let result: ReturnType<typeof eightfoldSearchPage>;
      try {
        const response = await fetchTextWithStatus(url, request);
        pagesFetched += 1;
        httpStatus = response.status;
        result = eightfoldSearchPage(response.text);
      } catch (error) {
        failures.push(collectorFailure(error, "listing", canonicalUrl(url)));
        break listing;
      }
      total ??= result.total;
      for (const position of result.positions) {
        listed.set(position.displayJobId, position);
      }
      start += result.positions.length;
      if (result.positions.length === 0 || start >= total) {
        break;
      }
    }
    if (listed.size >= (total ?? 0)) {
      break;
    }
  }
  if (failures.length === 0 && listed.size < (total ?? 0)) {
    truncated = true;
    failures.push(
      collectorFailure(
        new CollectorError(
          `Eightfold search showed ${listed.size} of ${total ?? "unknown"} postings`,
          "truncated",
        ),
        "listing",
        `${origin}/api/pcsx/search`,
      ),
    );
  }

  const jobs: RawJobPosting[] = [];
  let outOfScopeCount = 0;
  for (const position of listed.values()) {
    const location = eightfoldWnyLocation(position);
    if (!location) {
      outOfScopeCount += 1;
      continue;
    }
    const params = new URLSearchParams({
      position_id: position.id,
      domain: config.domain,
      hl: "en",
    });
    const detailUrl = `${origin}/api/pcsx/position_details?${params.toString()}`;
    let detail: z.infer<typeof detailSchema>["data"];
    try {
      const response = await fetchTextWithStatus(detailUrl, request);
      pagesFetched += 1;
      const parsed = parsedJson(response.text, detailSchema);
      if (!parsed || parsed.data.displayJobId !== position.displayJobId) {
        throw new CollectorError(
          `Eightfold position ${position.displayJobId} answered without its details`,
          "invalid_response",
        );
      }
      detail = parsed.data;
    } catch (error) {
      detailFailures.push(
        collectorFailure(
          error,
          "detail",
          canonicalUrl(detailUrl),
          position.displayJobId,
        ),
      );
      continue;
    }
    const url =
      canonicalUrl(detail.publicUrl ?? position.publicUrl) ??
      canonicalUrl(position.positionUrl, origin) ??
      `${origin}/careers/job/${encodeURIComponent(position.id)}`;
    jobs.push({
      source,
      externalId: position.displayJobId,
      title: detail.name ?? position.name,
      employer: source.organization ?? null,
      url,
      applicationUrl: url,
      description: detail.jobDescription ?? null,
      location,
      // Pay, when the employer posts it, is in the description's own words.
      pay: null,
      opportunityKind: config.opportunityKind ?? "job",
      sector: source.sector,
      sourceTier: source.sourceTier,
      workMode: workModeFromText(position.workLocationOption),
      employmentType: null,
      postedAt: postedDate(position.postedTs),
      deadline: null,
    });
  }

  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = {
    sourceTotal: total,
    outOfScopeCount,
    notes: [
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

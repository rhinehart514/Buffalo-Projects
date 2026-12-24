import { z } from "zod";

import type { RawJobPosting, RawLocation } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import { jsonObjectAt } from "./embeddedJson";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";
import { findWnyMunicipality } from "@/places/wnyMunicipalities";

const paylocityConfig = {
  /**
   * Public board page, e.g.
   * `https://recruiting.paylocity.com/recruiting/jobs/All/{companyGuid}/{name}`.
   */
  boardUrl: z.string(),
  maxJobs: count.optional(),
  /** Read each posting page for its full description and posted pay. */
  includeDetails: z.boolean().optional(),
};

export type PaylocityCollectorConfig = CollectorConfig<typeof paylocityConfig>;

export const paylocityCollector = defineCollector({
  name: "paylocity-board",
  config: paylocityConfig,
  collect: collectPaylocityJobsResult,
});

const PAYLOCITY_ORIGIN = "https://recruiting.paylocity.com";

const boardLocationSchema = z
  .object({
    Address: z.string().nullish(),
    Address2: z.string().nullish(),
    City: z.string().nullish(),
    State: z.string().nullish(),
    Zip: z.string().nullish(),
    Country: z.string().nullish(),
  })
  .nullish();

const boardJobSchema = z.object({
  JobId: z.number().int().positive(),
  JobTitle: z.string().nullish(),
  PublishedDate: z.string().nullish(),
  IsInternal: z.boolean().nullish(),
  IsRemote: z.boolean().nullish(),
  JobLocation: boardLocationSchema,
});

const boardPageDataSchema = z.looseObject({
  Jobs: z.array(z.unknown()),
});

export type PaylocityBoardJob = z.infer<typeof boardJobSchema>;
export type PaylocityPageData = z.infer<typeof boardPageDataSchema>;

/** The pageData JSON text, parsed and checked for its Jobs list. */
function parsePageData(json: string): PaylocityPageData {
  let parsed;
  try {
    parsed = boardPageDataSchema.safeParse(JSON.parse(json));
  } catch (error) {
    throw new CollectorError(
      `Paylocity pageData was not JSON: ${error instanceof Error ? error.message : String(error)}`,
      "invalid_response",
    );
  }
  if (!parsed.success) {
    throw new CollectorError(
      "Paylocity board pageData had no Jobs list",
      "invalid_response",
    );
  }
  return parsed.data;
}

/**
 * The object literal assigned to `window.pageData` in a Paylocity page.
 * Brace matching skips braces inside JSON strings.
 */
export function paylocityPageData(html: string): PaylocityPageData {
  const marker = /window\.pageData\s*=\s*\{/u.exec(html);
  if (!marker) {
    throw new CollectorError(
      "Paylocity page carried no window.pageData",
      "invalid_response",
    );
  }
  const start = marker.index + marker[0].length - 1;
  const json = jsonObjectAt(html, start);
  if (json) {
    return parsePageData(json);
  }
  throw new CollectorError(
    "Paylocity pageData object never closed",
    "invalid_response",
  );
}

/** The public openings a board page lists; internal-only postings are left out. */
export function paylocityBoardJobs(html: string): PaylocityBoardJob[] {
  return paylocityPageData(html).Jobs.flatMap((row) => {
    const job = boardJobSchema.safeParse(row);
    return job.success && job.data.IsInternal !== true ? [job.data] : [];
  });
}

/** A location a source gave as one line of text rather than parts. */
function isLocationText(location: string | RawLocation): location is string {
  return typeof location === "string";
}

/** A place in New York whose city, when named, is a WNY municipality. */
function isWnyPlace(
  city: string | null | undefined,
  state: string | null | undefined,
): boolean {
  const town = city?.trim();
  const region = state?.trim().toUpperCase();
  if (region && region !== "NY" && region !== "NEW YORK") {
    return false;
  }
  return town ? findWnyMunicipality(town) !== null : false;
}

/**
 * Worth reading the posting page: remote, placed nowhere on the board (the
 * page may place it), or in a WNY municipality. Boards of national employers
 * (Lactalis) list every plant.
 */
export function paylocityJobMayBeWny(job: PaylocityBoardJob): boolean {
  if (job.IsRemote) {
    return true;
  }
  const city = job.JobLocation?.City?.trim();
  const state = job.JobLocation?.State?.trim();
  if (!city && !state) {
    return true;
  }
  return isWnyPlace(city, state);
}

/**
 * The board's street address. A remote posting keeps only its state and
 * country ("OFF-SITE" is not an address), which say who may apply.
 */
function boardLocation(job: PaylocityBoardJob): RawLocation | null {
  const place = job.JobLocation;
  const city = place?.City?.trim();
  const region = place?.State?.trim();
  const rawCountry = place?.Country?.trim();
  const country = rawCountry
    ? /^usa?$/iu.test(rawCountry)
      ? "US"
      : rawCountry
    : null;
  if (!place || !city) {
    return job.IsRemote && (region || country)
      ? { region: region || null, country }
      : null;
  }
  const address = [place.Address, place.Address2]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
  return {
    address: address || null,
    city,
    region: region || null,
    postalCode: place.Zip?.trim() || null,
    country,
  };
}

export function paylocityDetailUrl(jobId: number): string {
  return `${PAYLOCITY_ORIGIN}/Recruiting/Jobs/Details/${jobId}`;
}

/**
 * Paylocity Recruiting public job boards
 * (`recruiting.paylocity.com/recruiting/jobs/All/{companyGuid}/{name}`).
 * The board page embeds every public opening in `window.pageData.Jobs`,
 * with its street address, so one read is the inventory. Each posting page
 * carries a schema.org JobPosting with the full description and posted pay.
 * The board belongs to one employer, so the configured organization is the
 * employer; JSON-LD names the legal entity ("Air & Liquid System
 * Corporation" for Buffalo Pumps) and is not checked against it.
 */
export async function collectPaylocityJobsResult(
  config: PaylocityCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const boardUrl = config.boardUrl;
  const source = buildSource(
    config,
    `paylocity:${new URL(boardUrl).pathname.split("/").filter(Boolean)[3] ?? "board"}`,
    boardUrl,
    "Paylocity Recruiting",
  );
  const maxJobs = boundedInteger(config.maxJobs, 1000, 1000);
  const includeDetails = config.includeDetails ?? true;

  let rows: PaylocityBoardJob[];
  let httpStatus: number;
  try {
    const response = await fetchTextWithStatus(boardUrl, {
      ...options,
      ...hostPolicyForUrl(boardUrl),
      headers: { Accept: "text/html", ...options.headers },
    });
    httpStatus = response.status;
    rows = paylocityBoardJobs(response.text);
  } catch (error) {
    return collectorResult(
      [],
      0,
      null,
      [],
      [collectorFailure(error, "listing", canonicalUrl(boardUrl))],
    );
  }

  const inScope = rows.filter(paylocityJobMayBeWny);
  let unplaced = 0;
  const jobs: RawJobPosting[] = [];
  const detailFailures: CollectorFailure[] = [];
  let pagesFetched = 1;
  for (const row of inScope.slice(0, maxJobs)) {
    const url = paylocityDetailUrl(row.JobId);
    const externalId = String(row.JobId);
    const listedPlace = boardLocation(row);
    let detail: RawJobPosting | null = null;
    if (includeDetails) {
      try {
        const response = await fetchTextWithStatus(url, {
          ...options,
          ...hostPolicyForUrl(url),
          headers: { Accept: "text/html", ...options.headers },
        });
        pagesFetched += 1;
        detail =
          extractJsonLdJobPostingsWithEvidence(response.text, url, {
            ...config,
            organization: null,
            organizationAliases: [],
            source: { ...source, organization: null },
          }).jobs[0] ?? null;
        if (!detail) {
          throw new CollectorError(
            "Paylocity posting page carried no JobPosting JSON-LD",
            "invalid_response",
            response.status,
          );
        }
      } catch (error) {
        const failure = {
          ...collectorFailure(error, "detail", url, externalId),
          kind: "detail" as const,
        };
        if (isGoneDetail(failure)) {
          detailFailures.push(failure);
          continue;
        }
        // Paylocity omits JSON-LD on pages whose location lacks a city or a
        // state: remote and head-office roles, and rows like HUNT's "WNY"
        // (Buffalo, no state) or Chautauqua Opportunities' Dunkirk posting
        // (2026-11-18). The board row stands in for the page.
        const completePlace = Boolean(listedPlace?.city && listedPlace.region);
        if (completePlace || failure.code !== "invalid_response") {
          detailFailures.push(failure);
        }
      }
    }
    const location = listedPlace ?? detail?.location ?? null;
    // A posting neither the board nor its page places in WNY is left out:
    // national boards list head-office roles with no location at all.
    if (
      !row.IsRemote &&
      (location === null ||
        (isLocationText(location)
          ? !isWnyLocationText(location)
          : !isWnyPlace(location.city, location.region)))
    ) {
      unplaced += 1;
      continue;
    }
    jobs.push({
      ...detail,
      source,
      externalId,
      title: detail?.title ?? row.JobTitle ?? null,
      employer: source.organization ?? null,
      url,
      applicationUrl: url,
      location,
      workMode: row.IsRemote ? "remote" : (detail?.workMode ?? null),
      postedAt: detail?.postedAt ?? row.PublishedDate ?? null,
      opportunityKind:
        config.opportunityKind ?? detail?.opportunityKind ?? "job",
      sector: source.sector,
      sourceTier: source.sourceTier,
    });
  }

  const truncated = inScope.length > maxJobs;
  const failures: CollectorFailure[] = truncated
    ? [
        {
          kind: "listing",
          code: "truncated",
          message: `Paylocity board lists ${inScope.length} postings that may be in WNY; read the first ${maxJobs}`,
          httpStatus,
          url: canonicalUrl(boardUrl),
          externalId: null,
        },
      ]
    : [];
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = {
    sourceTotal: rows.length,
    outOfScopeCount: rows.length - inScope.length + unplaced,
  };
  return result;
}

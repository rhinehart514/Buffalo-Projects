/**
 * Phenom career sites (jobs.cvshealth.com, careers.dollartree.com, ...): the
 * employer's own careers domain, served by Phenom over the employer's ATS.
 *
 * Every page embeds its data as `phApp.ddo = {...}`. The search page
 * (`/us/en/search-results?qstate=New York&from=N`) lists one page of postings
 * with the total, filtered by the state facet; each posting's own page
 * (`/us/en/job/{jobId}`) carries the full description. A posting that closed
 * answers 410. The job id is the ATS requisition id (R-0618201), so a source
 * that used to read the same employer's Workday board keeps its job ids.
 */
import { z } from "zod";

import type { RawJobPosting, RawLocation } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import { embeddedObject } from "./embeddedJson";
import {
  boundedInteger,
  buildSource,
  calendarDate,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  isGoneDetail,
  locationInput,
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

const phenomConfig = {
  /** The career site origin, e.g. `https://jobs.cvshealth.com`. */
  siteUrl: z.string(),
  /** The site's locale path; `/us/en` on every site read so far. */
  localePath: z.string().optional(),
  /** The `state` facet values to list, e.g. `["New York"]`. */
  states: strings,
  /** Postings per search page; the sites answer up to 500. */
  pageSize: count.optional(),
  maxPages: count.optional(),
  maxJobs: count.optional(),
};

type PhenomCollectorConfig = CollectorConfig<typeof phenomConfig>;

export const phenomCollector = defineCollector({
  name: "phenom-career-site",
  config: phenomConfig,
  collect: collectPhenomJobsResult,
});

const text = z
  .string()
  .transform((value) => value.trim())
  .nullish()
  .catch(null);

const listingSchema = z.object({
  jobId: z.string().min(1),
  title: text,
  city: text,
  state: text,
  country: text,
  address: text,
  postalCode: text,
  multi_location: z.array(z.string()).nullish().catch(null),
});
type PhenomListing = z.infer<typeof listingSchema>;

const searchSchema = z.object({
  eagerLoadRefineSearch: z.object({
    totalHits: z.number().int().nonnegative(),
    data: z.object({
      jobs: z.array(z.unknown()),
      aggregations: z
        .array(
          z.object({
            field: z.string(),
            value: z.record(z.string(), z.number()).catch({}),
          }),
        )
        .catch([]),
    }),
  }),
});

/** Phenom returns at most this many values for one facet. */
const CITY_FACET_CAP = 1_000;

const detailSchema = z.object({
  jobDetail: z.object({
    data: z.object({
      job: z.object({
        jobId: z.string().min(1),
        title: text,
        description: text,
        type: text,
        remote: text,
        postedDate: text,
      }),
    }),
  }),
});

const DDO_MARKER = /phApp\.ddo\s*=\s*/u;

/**
 * One search page's postings, the total the site reports, and its city
 * facet: each city the whole result set names, with its count.
 */
export function phenomSearchPage(html: string): {
  total: number;
  listings: PhenomListing[];
  cities: Record<string, number>;
} {
  const parsed = embeddedObject(html, DDO_MARKER, searchSchema);
  if (!parsed) {
    throw new CollectorError(
      "Phenom search page carries no phApp.ddo search results",
      "invalid_response",
    );
  }
  const search = parsed.eagerLoadRefineSearch;
  return {
    total: search.totalHits,
    cities:
      search.data.aggregations.find(({ field }) => field === "city")?.value ??
      {},
    listings: search.data.jobs.flatMap((row) => {
      const listing = listingSchema.safeParse(row);
      return listing.success ? [listing.data] : [];
    }),
  };
}

/**
 * What a posting's own page states, in the words and dates a visitor sees. Its
 * JSON-LD is written for search engines and differs: `datePosted` is moved
 * forward to keep the posting fresh (Advance Auto's R-0500873 said 2026-12-31
 * for a posting dated 2026-05-20), and `employmentType` says FULL_TIME when
 * the employer gave none.
 */
export function phenomPostingFromHtml(
  html: string,
): Pick<
  RawJobPosting,
  "title" | "description" | "employmentType" | "postedAt"
> | null {
  const job = embeddedObject(html, DDO_MARKER, detailSchema)?.jobDetail.data
    .job;
  return job
    ? {
        title: job.title,
        description: job.description,
        employmentType: employmentTypeFromText(job.type),
        postedAt: calendarDate(job.postedDate),
      }
    : null;
}

/**
 * Where a posting is, as the site states it: its primary place when that is
 * in WNY, else the first WNY place among its other locations, else null.
 */
function phenomWnyLocation(
  listing: PhenomListing,
): string | RawLocation | null {
  const primary = [listing.city, listing.state].filter(Boolean).join(", ");
  if (primary && isWnyLocationText(primary)) {
    return locationInput({
      address: listing.address,
      city: listing.city,
      region: listing.state,
      postalCode: listing.postalCode,
      country: listing.country,
    });
  }
  return (listing.multi_location ?? []).find(isWnyLocationText) ?? null;
}

export async function collectPhenomJobsResult(
  config: PhenomCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const site = new URL(config.siteUrl);
  if (site.protocol !== "https:") {
    throw new Error(`Invalid Phenom site: ${config.siteUrl}`);
  }
  const origin = site.origin;
  const base = `${origin}${(config.localePath ?? "/us/en").replace(/\/+$/u, "")}`;
  const source = buildSource(
    config,
    `phenom:${new URL(origin).hostname}`,
    `${base}/search-results`,
    "Phenom",
  );
  const request = { ...options, ...hostPolicyForUrl(origin) };
  const html = {
    ...request,
    headers: {
      Accept: "text/html, application/xhtml+xml",
      ...options.headers,
    },
  };
  const pageSize = boundedInteger(config.pageSize, 100, 500);
  const maxPages = boundedInteger(config.maxPages, 20, 100);
  const maxJobs = boundedInteger(config.maxJobs, 500, 2000);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listed = new Map<string, PhenomListing>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal = 0;
  let stateTotal = 0;
  let truncated = false;

  /**
   * Every posting a query lists. A city's postings usually fit one page
   * (`size`); across pages, postings of equal rank trade places between
   * reads (Family Dollar's 33 Buffalo postings showed 27 distinct ids in four
   * pages of ten), so a read that sees fewer distinct postings than the total
   * pages through once more; still short, it is a partial read.
   */
  async function readQuery(
    query: Record<string, string>,
  ): Promise<number | null> {
    let total: number | null = null;
    const seen = new Set<string>();
    for (let pass = 0; pass < 2; pass += 1) {
      let from = 0;
      for (let page = 0; page < maxPages; page += 1) {
        const params = new URLSearchParams({
          ...query,
          size: String(pageSize),
        });
        if (from > 0) {
          params.set("from", String(from));
        }
        const url = `${base}/search-results?${params.toString()}`;
        let result: ReturnType<typeof phenomSearchPage>;
        try {
          const response = await fetchTextWithStatus(url, html);
          pagesFetched += 1;
          httpStatus = response.status;
          result = phenomSearchPage(response.text);
        } catch (error) {
          failures.push(collectorFailure(error, "listing", url));
          return null;
        }
        total ??= result.total;
        for (const listing of result.listings) {
          seen.add(listing.jobId);
          listed.set(listing.jobId, listing);
        }
        from += result.listings.length;
        if (result.listings.length === 0 || from >= total) {
          break;
        }
      }
      if (seen.size >= (total ?? 0)) {
        return total ?? 0;
      }
    }
    truncated = true;
    failures.push(
      collectorFailure(
        new CollectorError(
          `Phenom search ${new URLSearchParams(query).toString()} showed ${seen.size} of ${total ?? "unknown"} postings`,
          "truncated",
        ),
        "listing",
        `${base}/search-results`,
      ),
    );
    return null;
  }

  async function readQueryHead(
    query: Record<string, string>,
  ): Promise<{ total: number; cities: Record<string, number> } | null> {
    const url = `${base}/search-results?${new URLSearchParams(query).toString()}`;
    try {
      const response = await fetchTextWithStatus(url, html);
      pagesFetched += 1;
      httpStatus = response.status;
      const result = phenomSearchPage(response.text);
      return { total: result.total, cities: result.cities };
    } catch (error) {
      failures.push(collectorFailure(error, "listing", url));
      return null;
    }
  }

  for (const state of config.states) {
    // The state's own listing names every city it has postings in; each WNY
    // city is then read on its own, a page or two instead of the whole state.
    const statewide = await readQueryHead({ qstate: state });
    if (!statewide) {
      continue;
    }
    stateTotal += statewide.total;
    const cityNames = Object.keys(statewide.cities);
    if (cityNames.length >= CITY_FACET_CAP) {
      truncated = true;
      failures.push(
        collectorFailure(
          new CollectorError(
            `Phenom lists ${cityNames.length} cities for ${state}, the facet cap; cities past it are unseen`,
            "truncated",
          ),
          "listing",
          `${base}/search-results`,
        ),
      );
    }
    for (const city of cityNames) {
      if (!isWnyLocationText(`${city}, ${state}`)) {
        continue;
      }
      sourceTotal += (await readQuery({ qstate: state, qcity: city })) ?? 0;
    }
  }

  const inScope = [...listed.values()].flatMap((listing) => {
    const location = phenomWnyLocation(listing);
    return location ? [{ listing, location }] : [];
  });
  if (inScope.length > maxJobs) {
    truncated = true;
    failures.push(
      collectorFailure(
        new CollectorError(
          `Phenom lists ${inScope.length} WNY postings; read the first ${maxJobs}`,
          "truncated",
        ),
        "listing",
        `${base}/search-results`,
      ),
    );
  }

  const jobs: RawJobPosting[] = [];
  for (const { listing, location } of inScope.slice(0, maxJobs)) {
    const url = `${base}/job/${encodeURIComponent(listing.jobId)}`;
    let detail: z.infer<typeof detailSchema>["jobDetail"]["data"]["job"];
    try {
      const response = await fetchTextWithStatus(url, html);
      pagesFetched += 1;
      const parsed = embeddedObject(response.text, DDO_MARKER, detailSchema);
      if (!parsed || parsed.jobDetail.data.job.jobId !== listing.jobId) {
        throw new CollectorError(
          `Phenom job page ${listing.jobId} carries no matching job detail`,
          "invalid_response",
        );
      }
      detail = parsed.jobDetail.data.job;
    } catch (error) {
      detailFailures.push(
        collectorFailure(error, "detail", url, listing.jobId),
      );
      continue;
    }
    jobs.push({
      source,
      externalId: listing.jobId,
      title: detail.title ?? listing.title,
      employer: source.organization ?? null,
      url,
      applicationUrl: url,
      description: detail.description,
      location,
      // Pay, when the employer posts it, is in the description's own words.
      pay: null,
      opportunityKind: config.opportunityKind ?? "job",
      sector: source.sector,
      sourceTier: source.sourceTier,
      workMode: workModeFromText(detail.remote),
      employmentType: employmentTypeFromText(detail.type),
      postedAt: calendarDate(detail.postedDate),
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
    sourceTotal,
    outOfScopeCount: listed.size - inScope.length,
    notes: [
      `Postings listed in ${config.states.join(", ")}: ${stateTotal}; in its WNY cities: ${listed.size}.`,
      `Closed since listed (410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

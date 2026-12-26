import { JSDOM } from "jsdom";
import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  workModeFromText,
} from "./http";
import { type CollectorResult } from "./types";
import { feedTimestamp, sourceTotalFromHtml } from "./xml";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { mayBeWnyListing } from "@/places/geography";

const successFactorsRssConfig = {
  /**
   * Career-site root, including a brand path when the site hosts several
   * brands (e.g. `https://careers.northeastgrocery.com/Tops`). The brand
   * path's `/search/` pages list only that brand's jobs.
   */
  siteUrl: z.string(),
  locale: z.string().optional(),
  /** The site's own place search ("NY"), for an employer hiring nationwide. */
  locationSearch: z.string().optional(),
  /** Bounds the listing; search pages hold 25 rows each. */
  maxJobs: count.optional(),
};

type SuccessFactorsRssCollectorConfig = CollectorConfig<
  typeof successFactorsRssConfig
>;

export const successFactorsRssCollector = defineCollector({
  name: "successfactors-rss",
  config: successFactorsRssConfig,
  collect: collectSuccessFactorsRssJobsResult,
  listingScope: mayBeWnyListing,
});

/** "Showing 1 to 25 of 152 Jobs" (tile layout) or "Results 1 – 25 of 84". */
const SEARCH_TOTAL_PATTERN =
  /\b(?:Showing|Results)\s+\d+\s*(?:to|–|-)\s*\d+\s+of\s+([\d,]+)/i;
/** RMK search pages hold 25 rows and page with `startrow`. */
const SEARCH_PAGE_SIZE = 25;
/**
 * A listing location that names a state ("Buffalo, NY, US, 14213", "Lodi,
 * CA, US"), not only a country ("White Plains, US").
 */
const STATED_REGION = /,\s*(?!US\b)[A-Z]{2}(?:,|\s*$)/;

interface SiteEndpoints {
  origin: string;
  jobPathPrefix: string;
  searchUrl: (startRow: number) => string;
}

function siteEndpoints(
  config: SuccessFactorsRssCollectorConfig,
): SiteEndpoints {
  const site = new URL(config.siteUrl);
  const basePath = site.pathname.replace(/\/+$/, "");
  const locale = encodeURIComponent(config.locale ?? "en_US");
  const place = config.locationSearch
    ? `&locationsearch=${encodeURIComponent(config.locationSearch)}`
    : "";
  const search = `${site.origin}${basePath}/search/?q=&locale=${locale}${place}`;
  return {
    origin: site.origin,
    jobPathPrefix: `${basePath}/job/`,
    searchUrl: (startRow) =>
      startRow === 0 ? search : `${search}&startrow=${startRow}`,
  };
}

/** Canonical job URL (query stripped) and numeric requisition ID. */
function jobIdentity(
  link: string | null,
  endpoints: SiteEndpoints,
): { url: string; externalId: string } | null {
  const canonical = canonicalUrl(link, endpoints.origin);
  if (!canonical) {
    return null;
  }
  const parsed = new URL(canonical);
  if (
    parsed.origin !== endpoints.origin ||
    !parsed.pathname.startsWith(endpoints.jobPathPrefix)
  ) {
    return null;
  }
  const externalId = parsed.pathname
    .split("/")
    .filter(Boolean)
    .reverse()
    .find((part) => /^\d+$/.test(part));
  return externalId
    ? { url: `${parsed.origin}${parsed.pathname}`, externalId }
    : null;
}

function text(element: Element | null | undefined): string | null {
  const value = element?.textContent?.replace(/\s+/g, " ").trim();
  return value ? value : null;
}

interface ListingRow {
  url: string;
  externalId: string;
  title: string | null;
  location: string | null;
  postedAt: string | null;
}

/**
 * The rows of one RMK search page, in either layout: the table
 * (`tr.data-row`, location and date columns) or tiles (`li.job-tile`, city
 * and state fields).
 */
function searchRows(html: string, endpoints: SiteEndpoints): ListingRow[] {
  const { document } = new JSDOM(html).window;
  const rows: ListingRow[] = [];
  for (const row of document.querySelectorAll("tr.data-row, li.job-tile")) {
    const link = row.querySelector("a.jobTitle-link");
    const identity = jobIdentity(
      link?.getAttribute("href") ?? row.getAttribute("data-url"),
      endpoints,
    );
    if (!identity) {
      continue;
    }
    const tileField = (name: string) =>
      text(row.querySelector(`[id$="-desktop-section-${name}-value"]`));
    const location =
      text(row.querySelector(".jobLocation")) ??
      ([tileField("city"), tileField("state"), tileField("country")]
        .filter(Boolean)
        .join(", ") ||
        null);
    rows.push({
      ...identity,
      title: text(link),
      location,
      postedAt: feedTimestamp(text(row.querySelector(".jobDate"))),
    });
  }
  return rows;
}

interface PostingPage {
  title: string | null;
  description: string | null;
  location: string | null;
  postedAt: string | null;
}

function itemContent(document: Document, prop: string): string | null {
  const value = document
    .querySelector(`[itemprop="${prop}"]`)
    ?.getAttribute("content")
    ?.trim();
  return value ? value : null;
}

/**
 * A posting page's title, description HTML, place as RMK writes it in
 * titles ("Depew, NY, US, 14043"), and schema.org datePosted
 * ("Thu Sep 24 07:00:00 UTC 2026"). `validThrough` is the posting's
 * scheduled unpost date, not an application deadline, so it is not read.
 */
export function successFactorsPostingPage(html: string): PostingPage | null {
  const { document } = new JSDOM(html).window;
  const title = text(document.querySelector('[itemprop="title"]'));
  const description =
    document.querySelector('[itemprop="description"]')?.innerHTML.trim() ||
    null;
  if (!title && !description) {
    return null;
  }
  // The first listed place is the one the site's search and feed show; the
  // microdata address is the posting's primary site, which differs for some
  // multi-site postings (listed in Buffalo, addressed in Brockton, MA).
  const listed = text(document.querySelector(".jobGeoLocation"));
  const place = [
    itemContent(document, "addressLocality"),
    itemContent(document, "addressRegion"),
    itemContent(document, "addressCountry"),
    itemContent(document, "postalCode"),
  ].filter(Boolean);
  const addressed = place.length > 0 ? place.join(", ") : null;
  return {
    title,
    description,
    location:
      listed && STATED_REGION.test(listed) ? listed : (addressed ?? listed),
    postedAt: feedTimestamp(itemContent(document, "datePosted")),
  };
}

/**
 * SAP SuccessFactors RMK career site, read the way its robots.txt allows:
 * the `/search/` pages list the jobs (25 a page, by `startrow`) and each
 * `/job/…/<id>/` page carries the posting. The RSS feed under `/services/`
 * is disallowed. Completeness is proven against the search page's stated
 * total; external IDs are the same numeric requisition IDs the feed used.
 */
export async function collectSuccessFactorsRssJobsResult(
  config: SuccessFactorsRssCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const endpoints = siteEndpoints(config);
  const source = buildSource(
    config,
    `successfactors:${new URL(config.siteUrl).host}`,
    config.siteUrl,
    "SAP SuccessFactors",
  );
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listing: ListingRow[] = [];
  const seenIds = new Set<string>();
  let sourceTotal: number | null = null;
  let httpStatus: number | null = null;
  let pagesFetched = 0;

  for (let startRow = 0; listing.length < maxJobs; ) {
    const url = endpoints.searchUrl(startRow);
    let rows: ListingRow[];
    try {
      const response = await fetchTextWithStatus(url, {
        ...options,
        ...hostPolicyForUrl(url),
        headers: { Accept: "text/html", ...options.headers },
      });
      httpStatus = response.status;
      pagesFetched += 1;
      rows = searchRows(response.text, endpoints);
      if (startRow === 0) {
        sourceTotal = sourceTotalFromHtml(response.text, SEARCH_TOTAL_PATTERN);
        if (sourceTotal === null) {
          throw new CollectorError(
            "SuccessFactors search page did not state a job total",
            "invalid_response",
            response.status,
          );
        }
      }
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(url)));
      break;
    }
    const fresh = rows.filter((row) => !seenIds.has(row.externalId));
    for (const row of fresh) {
      seenIds.add(row.externalId);
      if (listing.length < maxJobs) {
        listing.push(row);
      }
    }
    startRow += SEARCH_PAGE_SIZE;
    if (fresh.length === 0 || startRow >= (sourceTotal ?? 0)) {
      break;
    }
  }

  const jobs: RawJobPosting[] = [];
  let outOfScopeCount = 0;
  for (const row of listing) {
    if (
      config.listingInScope &&
      !config.listingInScope(
        row.location && STATED_REGION.test(row.location) ? row.location : null,
      )
    ) {
      outOfScopeCount += 1;
      continue;
    }
    let page: PostingPage | null = null;
    try {
      const response = await fetchTextWithStatus(row.url, {
        ...options,
        ...hostPolicyForUrl(row.url),
        headers: { Accept: "text/html", ...options.headers },
      });
      page = successFactorsPostingPage(response.text);
      if (!page) {
        throw new CollectorError(
          "SuccessFactors posting page carried no posting microdata",
          "invalid_response",
          response.status,
        );
      }
    } catch (error) {
      detailFailures.push(
        collectorFailure(error, "detail", row.url, row.externalId),
      );
    }
    const location = page?.location ?? row.location;
    jobs.push({
      source,
      externalId: row.externalId,
      title: page?.title ?? row.title,
      employer: source.organization ?? null,
      url: row.url,
      applicationUrl: row.url,
      description: page?.description ?? null,
      location,
      opportunityKind: config.opportunityKind ?? "job",
      sector: source.sector,
      sourceTier: source.sourceTier,
      workMode: workModeFromText(location),
      postedAt: page?.postedAt ?? row.postedAt,
    });
  }

  const listed = jobs.length + outOfScopeCount;
  const truncated =
    failures.length === 0 && sourceTotal !== null && listed < sourceTotal;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `SuccessFactors search listed ${listed} of ${sourceTotal} jobs`,
      httpStatus,
      url: canonicalUrl(endpoints.searchUrl(0)),
      externalId: null,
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
  result.evidence = { sourceTotal, outOfScopeCount };
  return result;
}

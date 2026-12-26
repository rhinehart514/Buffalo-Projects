import { decodeHtmlEntities } from "@buffalo/schema";
import { z } from "zod";

/**
 * TalentBrew (Radancy) career sites on the employer's own domain
 * (jobs.wegmans.com, www.att.jobs, careers.petco.com).
 *
 * Their robots.txt disallows `/search-jobs/`, so the collector reads the
 * server-rendered location page for a state instead
 * (`/location/new-york-jobs/117/6252001-5128638/3`, then `/2`, `/3`, ...).
 * It names each posting's page and place and states the total. Each WNY
 * posting's own page carries a schema.org JobPosting with the full text and
 * the ATS requisition id (R0305196), so a source that used to read the same
 * employer's Workday board keeps its job ids.
 */

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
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

const talentBrewConfig = {
  /** The career site origin, e.g. `https://www.att.jobs`. */
  siteUrl: z.string(),
  /** The state's location page path, without a page number. */
  locationPath: z.string(),
  maxPages: count.optional(),
  /**
   * The label of the posting page's pay line, when the employer shows pay
   * there and not in the JobPosting (Wegmans: `<dt>Starting Pay</dt>`).
   */
  payLabel: z.string().optional(),
};

type TalentBrewCollectorConfig = CollectorConfig<typeof talentBrewConfig>;

export const talentBrewCollector = defineCollector({
  name: "talentbrew-location-pages",
  config: talentBrewConfig,
  collect: collectTalentBrewJobsResult,
});

interface TalentBrewListing {
  jobId: string;
  path: string;
  title: string | null;
  location: string | null;
}

const ANCHOR =
  /<a\b[^>]*?href="(\/(?:[a-z]{2}\/)?job\/[^"]+)"[^>]*?data-job-id="(\d+)"[^>]*>/giu;
const LOCATION = /class="[^"]*\bjob-location\b[^"]*"[^>]*>([^<]+)</iu;
/** The title is the link's text, or the heading inside the link. */
const TITLE = /^\s*(?:<h\d[^>]*>)?\s*([^<]+)/iu;

function decodeEntities(value: string): string {
  return decodeHtmlEntities(value).replace(/\s+/gu, " ").trim();
}

/** One location page: its postings in page order and the stated totals. */
export function talentBrewLocationPage(html: string): {
  total: number;
  pages: number;
  listings: TalentBrewListing[];
} {
  const total = /data-total-results="(\d+)"/u.exec(html)?.[1];
  const pages = /data-total-pages="(\d+)"/u.exec(html)?.[1];
  if (total === undefined || pages === undefined) {
    throw new CollectorError(
      "TalentBrew location page states no data-total-results",
      "invalid_response",
    );
  }
  const anchors = [...html.matchAll(ANCHOR)];
  const listings = anchors.map((match, index) => {
    // A posting's place sits between its link and the next posting's.
    const end = anchors[index + 1]?.index ?? html.length;
    const block = html.slice(match.index, end);
    const place = LOCATION.exec(block)?.[1];
    const title = TITLE.exec(block.slice(match[0].length))?.[1];
    return {
      path: match[1] ?? "",
      jobId: match[2] ?? "",
      title: title ? decodeEntities(title) || null : null,
      location: place ? decodeEntities(place) || null : null,
    };
  });
  return { total: Number(total), pages: Number(pages), listings };
}

/** The text of the `<dd>` after the page's `<dt>{label}</dt>`, else null. */
export function talentBrewLabeledValue(
  html: string,
  label: string,
): string | null {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const value = new RegExp(
    `<dt[^>]*>\\s*${escaped}\\s*</dt>\\s*<dd[^>]*>([^<]+)</dd>`,
    "iu",
  ).exec(html)?.[1];
  return value ? decodeEntities(value) || null : null;
}

export async function collectTalentBrewJobsResult(
  config: TalentBrewCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const site = new URL(config.siteUrl);
  if (site.protocol !== "https:" || !config.locationPath.startsWith("/")) {
    throw new Error(`Invalid TalentBrew site: ${config.siteUrl}`);
  }
  const origin = site.origin;
  const firstPage = `${origin}${config.locationPath.replace(/\/+$/u, "")}`;
  const source = buildSource(
    config,
    `talentbrew:${site.hostname}`,
    firstPage,
    "TalentBrew",
  );
  const request = {
    ...options,
    ...hostPolicyForUrl(origin),
    headers: {
      Accept: "text/html, application/xhtml+xml",
      ...options.headers,
    },
  };
  const maxPages = boundedInteger(config.maxPages, 40, 100);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listed = new Map<string, TalentBrewListing>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let total: number | null = null;
  let truncated = false;

  // Postings with equal rank can trade places between page reads; a pass
  // that sees fewer than the stated total reads the pages once more.
  listing: for (let pass = 0; pass < 2; pass += 1) {
    let pageCount = 1;
    for (let page = 1; page <= Math.min(pageCount, maxPages); page += 1) {
      const url = page === 1 ? firstPage : `${firstPage}/${page}`;
      let result: ReturnType<typeof talentBrewLocationPage>;
      try {
        const response = await fetchTextWithStatus(url, request);
        pagesFetched += 1;
        httpStatus = response.status;
        result = talentBrewLocationPage(response.text);
      } catch (error) {
        failures.push(collectorFailure(error, "listing", url));
        break listing;
      }
      total ??= result.total;
      pageCount = result.pages;
      for (const row of result.listings) {
        listed.set(row.jobId, row);
      }
      if (result.listings.length === 0) {
        break;
      }
    }
    if (pageCount > maxPages || listed.size >= (total ?? 0)) {
      truncated = pageCount > maxPages;
      break;
    }
  }
  if (failures.length === 0 && (truncated || listed.size < (total ?? 0))) {
    truncated = true;
    failures.push(
      collectorFailure(
        new CollectorError(
          `TalentBrew location pages showed ${listed.size} of ${total ?? "unknown"} postings`,
          "truncated",
        ),
        "listing",
        firstPage,
      ),
    );
  }

  const jobs: RawJobPosting[] = [];
  let outOfScopeCount = 0;
  let noPostingCount = 0;
  for (const row of listed.values()) {
    // A posting without a stated place is read so its page can say.
    if (row.location && !isWnyLocationText(row.location)) {
      outOfScopeCount += 1;
      continue;
    }
    const url = `${origin}${row.path}`;
    let posting: RawJobPosting | undefined;
    let statedPay: string | null = null;
    try {
      const response = await fetchTextWithStatus(url, request);
      pagesFetched += 1;
      posting = extractJsonLdJobPostingsWithEvidence(response.text, url, {
        ...config,
        source,
        organizationMismatchAction: "quarantine",
      }).jobs[0];
      statedPay = config.payLabel
        ? talentBrewLabeledValue(response.text, config.payLabel)
        : null;
    } catch (error) {
      detailFailures.push(collectorFailure(error, "detail", url, row.jobId));
      continue;
    }
    if (!posting) {
      noPostingCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: posting.externalId ?? row.jobId,
      title: posting.title ?? row.title,
      employer: source.organization ?? posting.employer ?? null,
      url,
      applicationUrl: url,
      // The page's own place when it states one, else the listing's.
      location: posting.location ?? row.location,
      pay: statedPay ?? posting.pay ?? null,
      opportunityKind: config.opportunityKind ?? "job",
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
    noPostingCount,
    notes: [
      `Postings whose page carries no JobPosting: ${noPostingCount}.`,
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

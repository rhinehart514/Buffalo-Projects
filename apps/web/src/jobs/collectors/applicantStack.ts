/**
 * ApplicantStack job boards (`{tenant}.applicantstack.com`).
 *
 * `/x/openings` lists every open posting in one table and counts them under
 * it ("Showing 1 - 69 of 69"). Each `/x/detail/{id}` page carries a schema.org
 * JobPosting; a posting taken down answers 404. The table's Location column
 * holds the employer's own labels ("School Location", "City Hall"), so the
 * place is read from the posting. The vendor's robots.txt allows both paths
 * and asks for five seconds between requests (`hostThrottle.ts`).
 */
import { JSDOM } from "jsdom";
import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
  calendarDate,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
  locationInput,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import { cellText } from "./pageText";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const applicantStackConfig = {
  /** The tenant origin, e.g. `https://buffaloschools.applicantstack.com`. */
  boardUrl: z.string(),
  maxJobs: count.optional(),
  /**
   * Every posting is in WNY (a local employer's own board); otherwise a
   * posting must state a WNY place to be kept.
   */
  localInventory: z.boolean().optional(),
};

export type ApplicantStackCollectorConfig = CollectorConfig<
  typeof applicantStackConfig
>;

export const applicantStackCollector = defineCollector({
  name: "applicantstack-board",
  config: applicantStackConfig,
  collect: collectApplicantStackJobsResult,
});

const TENANT_ORIGIN =
  /^https:\/\/(?!www\d*\.)[a-z0-9-]+\.applicantstack\.com$/u;
const DETAIL_PATH = /^\/x\/detail\/([a-z0-9]+)$/iu;
const SHOWING = /Showing\s+[\d,]+\s*-\s*[\d,]+\s+of\s+([\d,]+)/iu;

/** The postings an openings page lists, and how many it says there are. */
export function applicantStackOpenings(
  html: string,
  origin: string,
): { total: number; postings: { id: string; url: string }[] } {
  const document = JSDOM.fragment(html);
  const table = document.querySelector("table#data-table");
  const showing = SHOWING.exec(
    document.querySelector(".tablepager")?.textContent ?? "",
  )?.[1];
  if (!table || showing === undefined) {
    throw new CollectorError(
      "ApplicantStack openings page has no table of openings with a count",
      "invalid_response",
    );
  }
  const postings = new Map<string, { id: string; url: string }>();
  for (const link of table.querySelectorAll("tbody a[href]")) {
    const url = canonicalUrl(link.getAttribute("href"), origin);
    const parsed = url ? new URL(url) : null;
    const id = parsed ? DETAIL_PATH.exec(parsed.pathname)?.[1] : undefined;
    if (parsed?.origin === origin && id) {
      postings.set(id, { id, url: `${origin}/x/detail/${id}` });
    }
  }
  return {
    total: Number(showing.replaceAll(",", "")),
    postings: [...postings.values()],
  };
}

/**
 * The title a posting page shows. Its JobPosting keeps the title of the form
 * the posting was copied from: on 12/25/2026 the page "Bus Aide 2026 - 2027
 * School Year" still said "2025 - 2026" there.
 */
export function applicantStackPageTitle(html: string): string | null {
  return cellText(JSDOM.fragment(html).querySelector("#contenttitle")) || null;
}

const placeSchema = z.looseObject({
  raw: z.string().nullish(),
  city: z.string().nullish(),
  region: z.string().nullish(),
});

/** Some postings write the state in the city too: "Buffalo, NY", "NY". */
function withoutRepeatedState(
  location: RawJobPosting["location"],
): RawJobPosting["location"] {
  const place = placeSchema.safeParse(location);
  if (!place.success || !place.data.city || !place.data.region) {
    return location;
  }
  const [city, state, ...rest] = place.data.city
    .split(",")
    .map((part) => part.trim());
  return city && state === place.data.region && rest.length === 0
    ? { ...place.data, city, raw: `${city}, ${state}` }
    : location;
}

function placeText(location: RawJobPosting["location"]): string | null {
  const input = locationInput(location);
  const stated = z.string().safeParse(input);
  if (stated.success) {
    return stated.data;
  }
  const place = placeSchema.safeParse(input);
  return place.success
    ? [place.data.city, place.data.region].filter(Boolean).join(", ") ||
        place.data.raw ||
        null
    : null;
}

export async function collectApplicantStackJobsResult(
  config: ApplicantStackCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = new URL(config.boardUrl).origin;
  if (!TENANT_ORIGIN.test(origin)) {
    throw new Error(`Invalid ApplicantStack tenant: ${config.boardUrl}`);
  }
  const boardUrl = `${origin}/x/openings`;
  const source = buildSource(
    config,
    `applicantstack:${new URL(origin).hostname}`,
    boardUrl,
    "ApplicantStack",
  );
  const request = {
    ...options,
    ...hostPolicyForUrl(origin),
    headers: { Accept: "text/html, application/xhtml+xml", ...options.headers },
  };
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let truncated = false;

  let listed: { id: string; url: string }[] = [];
  try {
    const response = await fetchTextWithStatus(boardUrl, request);
    pagesFetched += 1;
    httpStatus = response.status;
    const openings = applicantStackOpenings(response.text, origin);
    sourceTotal = openings.total;
    listed = openings.postings.slice(
      0,
      boundedInteger(config.maxJobs, 500, 2000),
    );
    if (listed.length < openings.total) {
      truncated = true;
      throw new CollectorError(
        `ApplicantStack board counts ${openings.total} openings; read ${listed.length}`,
        "truncated",
      );
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", boardUrl));
  }

  for (const { id, url } of listed) {
    let posting: RawJobPosting | undefined;
    let title: string | null = null;
    try {
      const response = await fetchTextWithStatus(url, request);
      pagesFetched += 1;
      posting = extractJsonLdJobPostingsWithEvidence(response.text, url, {
        ...config,
        source,
        organizationMismatchAction: "quarantine",
      }).jobs[0];
      title = applicantStackPageTitle(response.text);
      if (!posting) {
        throw new CollectorError(
          `ApplicantStack posting ${id} has no JobPosting for this employer`,
          "invalid_response",
        );
      }
    } catch (error) {
      detailFailures.push(collectorFailure(error, "detail", url, id));
      continue;
    }
    const location = withoutRepeatedState(posting.location);
    const place = placeText(location);
    if (!config.localInventory && !(place && isWnyLocationText(place))) {
      outOfScopeCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: id,
      title: title ?? posting.title,
      location,
      employer: source.organization ?? posting.employer ?? null,
      url,
      applicationUrl: url,
      postedAt: calendarDate(posting.postedAt),
      deadline: calendarDate(posting.deadline),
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
    outOfScopeCount,
    notes: [
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

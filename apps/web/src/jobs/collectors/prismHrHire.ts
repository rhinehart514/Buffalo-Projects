/**
 * PrismHR Hiring boards (`{tenant}.prismhr-hire.com`, run by HiringThing).
 *
 * Each board publishes its openings at `/api/rss.xml` ("Subscribe via RSS")
 * with a place for each, and names the same openings on its front page. The
 * feed carries no dates, pay or paging, so the front page is read too: an
 * opening it names and the feed lacks means the feed was cut short. Each
 * posting page carries a schema.org JobPosting with the full text, the date
 * posted and any pay the employer entered. A closed posting answers 404.
 */
import { z } from "zod";

import type { RawJobPosting, RawLocation } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
  calendarDate,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";
import { parseXmlDocument, singleLine, xmlChildren, xmlChildText } from "./xml";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const prismHrHireConfig = {
  /** The tenant origin, e.g. `https://acme.prismhr-hire.com`. */
  boardUrl: z.string(),
  maxJobs: count.optional(),
};

type PrismHrHireCollectorConfig = CollectorConfig<typeof prismHrHireConfig>;

export const prismHrHireCollector = defineCollector({
  name: "prismhr-hire-rss",
  config: prismHrHireConfig,
  collect: collectPrismHrHireJobsResult,
});

const TENANT_ORIGIN = /^https:\/\/(?!www\.)[a-z0-9-]+\.prismhr-hire\.com$/u;
const JOB_PATH = /^\/job\/(\d+)(?:\/|$)/u;
const JOB_LINK = /href="\/job\/(\d+)(?:\/[^"]*)?"/gu;

const listingSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  url: z.string(),
  location: z.string().nullable(),
});
type PrismHrListing = z.infer<typeof listingSchema>;

/** The openings a board's feed lists; `invalid` counts the unreadable ones. */
export function prismHrFeed(
  xml: string,
  origin: string,
): { listings: PrismHrListing[]; invalid: number } {
  const root = parseXmlDocument(xml).documentElement;
  const channel = xmlChildren(root, "channel")[0];
  if (root.localName !== "rss" || !channel) {
    throw new CollectorError(
      "PrismHR feed is not an RSS channel",
      "invalid_response",
    );
  }
  const listings = new Map<string, PrismHrListing>();
  let invalid = 0;
  for (const item of xmlChildren(channel, "item")) {
    const url = canonicalUrl(xmlChildText(item, "link"));
    const link = url ? new URL(url) : null;
    const parsed = listingSchema.safeParse({
      id: link?.origin === origin ? JOB_PATH.exec(link.pathname)?.[1] : null,
      title: singleLine(xmlChildText(item, "title")),
      url,
      location: singleLine(xmlChildText(item, "location")),
    });
    if (parsed.success) {
      listings.set(parsed.data.id, parsed.data);
    } else {
      invalid += 1;
    }
  }
  return { listings: [...listings.values()], invalid };
}

/** The posting ids a board's front page names. */
export function prismHrBoardJobIds(html: string): Set<string> {
  // Every board links its own feed; a page without the link is not a board.
  if (!html.includes("/api/rss.xml")) {
    throw new CollectorError(
      "PrismHR front page is not a job board",
      "invalid_response",
    );
  }
  return new Set([...html.matchAll(JOB_LINK)].map((match) => match[1]!));
}

const placeSchema = z.object({
  city: z.string().nullish(),
  region: z.string().nullish(),
  country: z.string().nullish(),
});

/** "Buffalo, NY, US" from a posting's stated place; null when it has none. */
function placeText(
  location: string | RawLocation | null | undefined,
): string | null {
  const text = z.string().safeParse(location);
  if (text.success) {
    return text.data;
  }
  const parsed = placeSchema.safeParse(location);
  return parsed.success
    ? [parsed.data.city, parsed.data.region, parsed.data.country]
        .filter(Boolean)
        .join(", ") || null
    : null;
}

export async function collectPrismHrHireJobsResult(
  config: PrismHrHireCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = config.boardUrl.replace(/\/+$/u, "");
  if (!TENANT_ORIGIN.test(origin)) {
    throw new Error(`Invalid PrismHR Hiring board: ${config.boardUrl}`);
  }
  const feedUrl = `${origin}/api/rss.xml`;
  const source = buildSource(
    config,
    `prismhr-hire:${new URL(origin).hostname}`,
    `${origin}/`,
    "PrismHR Hiring",
  );
  const request = { ...options, ...hostPolicyForUrl(origin) };
  const pageRequest = {
    ...request,
    headers: { Accept: "text/html, application/xhtml+xml", ...options.headers },
  };
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let listings: PrismHrListing[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let truncated = false;
  const fail = (
    message: string,
    code: "invalid_response" | "truncated",
    url: string,
  ) =>
    failures.push(
      collectorFailure(new CollectorError(message, code), "listing", url),
    );

  try {
    const response = await fetchTextWithStatus(feedUrl, {
      ...request,
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        ...options.headers,
      },
    });
    pagesFetched += 1;
    httpStatus = response.status;
    const feed = prismHrFeed(response.text, origin);
    listings = feed.listings;
    sourceTotal = listings.length + feed.invalid;
    if (feed.invalid > 0) {
      fail(
        `PrismHR feed has ${feed.invalid} openings without an id, title or link on this board`,
        "invalid_response",
        feedUrl,
      );
    }
  } catch (error) {
    return collectorResult(
      [],
      pagesFetched,
      httpStatus,
      [],
      [collectorFailure(error, "listing", feedUrl)],
    );
  }

  try {
    const response = await fetchTextWithStatus(`${origin}/`, pageRequest);
    pagesFetched += 1;
    const inFeed = new Set(listings.map((listing) => listing.id));
    const missing = [...prismHrBoardJobIds(response.text)].filter(
      (id) => !inFeed.has(id),
    );
    if (missing.length > 0) {
      truncated = true;
      sourceTotal += missing.length;
      fail(
        `PrismHR board names ${missing.length} openings its feed lacks`,
        "truncated",
        feedUrl,
      );
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", `${origin}/`));
  }

  // An opening the feed places nowhere is read: its own page may place it.
  const inScope = listings.filter(
    ({ location }) => location === null || isWnyLocationText(location),
  );
  let outOfScopeCount = listings.length - inScope.length;
  const maxJobs = boundedInteger(config.maxJobs, 500, 2000);
  if (inScope.length > maxJobs) {
    truncated = true;
    fail(
      `PrismHR feed lists ${inScope.length} openings that may be in WNY; read the first ${maxJobs}`,
      "truncated",
      feedUrl,
    );
  }

  for (const listing of inScope.slice(0, maxJobs)) {
    const { id, url } = listing;
    let posting: RawJobPosting | undefined;
    try {
      const response = await fetchTextWithStatus(url, pageRequest);
      pagesFetched += 1;
      posting = extractJsonLdJobPostingsWithEvidence(response.text, url, {
        ...config,
        source,
      }).jobs.find(
        (job) => JOB_PATH.exec(new URL(job.url ?? url).pathname)?.[1] === id,
      );
      if (!posting) {
        throw new CollectorError(
          `PrismHR posting ${id} carried no JobPosting of its own`,
          "invalid_response",
        );
      }
    } catch (error) {
      detailFailures.push(collectorFailure(error, "detail", url, id));
      continue;
    }
    const stated = placeText(posting.location);
    if (!isWnyLocationText(stated ?? listing.location ?? "")) {
      outOfScopeCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: id,
      title: posting.title ?? listing.title,
      employer: source.organization ?? posting.employer ?? null,
      url,
      applicationUrl: url,
      location: stated ? posting.location : listing.location,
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

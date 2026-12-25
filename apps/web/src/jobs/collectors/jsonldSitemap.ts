import { z } from "zod";

/**
 * An employer's own careers site whose sitemap names one page per posting
 * and whose posting pages carry a schema.org JobPosting
 * (www.dickssportinggoods.jobs: `/jobs-sitemap.xml`, then
 * `/job/{title}/{city}-{st}/{id}/`).
 *
 * When the posting path names its place, postings outside the configured
 * states, or not in WNY, are counted without fetching their page. When it
 * doesn't, a page an earlier run read as outside WNY is skipped until its
 * recheck (outsidePostings.ts). A sitemap can name postings that have
 * closed, so a posting is published only when its page still answers with a
 * JobPosting; a 404 or 410 is a closed one.
 */
import type { RawJobPosting } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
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
import { parseXmlDocument, xmlChildren, xmlChildText } from "./xml";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

const jsonLdSitemapConfig = {
  /** The sitemap listing posting pages, on the employer's own site. */
  sitemapUrl: z.string(),
  /**
   * A posting page's path. Named group `id` is the posting's id; optional
   * groups `place` and `state` (slugs, `amherst` and `ny`) place it.
   */
  jobPathPattern: z.string(),
  /** Two-letter state slugs a placed posting must be in, e.g. `["ny"]`. */
  states: strings.optional(),
  maxJobs: count.optional(),
};

type JsonLdSitemapCollectorConfig = CollectorConfig<typeof jsonLdSitemapConfig>;

export const jsonLdSitemapCollector = defineCollector({
  name: "jsonld-sitemap",
  config: jsonLdSitemapConfig,
  collect: collectJsonLdSitemapJobsResult,
});

interface SitemapPosting {
  url: string;
  id: string;
  /** "Amherst, NY" when the path names the place; else null. */
  place: string | null;
  state: string | null;
  lastmod: string | null;
}

/** The posting pages a sitemap names, in sitemap order, deduped by id. */
export function sitemapPostings(
  xml: string,
  origin: string,
  pattern: RegExp,
): SitemapPosting[] {
  const root = parseXmlDocument(xml).documentElement;
  if (root.localName !== "urlset") {
    throw new CollectorError("Sitemap is not a urlset", "invalid_response");
  }
  const seen = new Set<string>();
  const postings: SitemapPosting[] = [];
  for (const entry of xmlChildren(root, "url")) {
    const url = canonicalUrl(xmlChildText(entry, "loc"));
    if (!url || new URL(url).origin !== origin) {
      continue;
    }
    const groups = pattern.exec(new URL(url).pathname)?.groups;
    const id = groups?.["id"];
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const state = groups["state"]?.toLowerCase() ?? null;
    const town = groups["place"]?.replace(/-/gu, " ") ?? null;
    postings.push({
      url,
      id,
      state,
      lastmod: xmlChildText(entry, "lastmod"),
      place: town && state ? `${town}, ${state.toUpperCase()}` : null,
    });
  }
  return postings;
}

export async function collectJsonLdSitemapJobsResult(
  config: JsonLdSitemapCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const sitemap = new URL(config.sitemapUrl);
  if (sitemap.protocol !== "https:") {
    throw new Error(`Invalid sitemap: ${config.sitemapUrl}`);
  }
  const origin = sitemap.origin;
  const pattern = new RegExp(config.jobPathPattern, "u");
  const source = buildSource(
    config,
    `jsonld-sitemap:${sitemap.hostname}`,
    `${origin}/`,
    "Career site sitemap",
  );
  const request = { ...options, ...hostPolicyForUrl(origin) };
  const states = config.states
    ? new Set(config.states.map((state) => state.toLowerCase()))
    : null;
  const maxJobs = boundedInteger(config.maxJobs, 300, 2000);
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let noPostingCount = 0;
  let truncated = false;

  let listed: SitemapPosting[] = [];
  try {
    const response = await fetchTextWithStatus(config.sitemapUrl, {
      ...request,
      headers: { Accept: "application/xml, text/xml", ...options.headers },
    });
    pagesFetched += 1;
    httpStatus = response.status;
    listed = sitemapPostings(response.text, origin, pattern);
    sourceTotal = listed.length;
  } catch (error) {
    failures.push(collectorFailure(error, "listing", config.sitemapUrl));
  }

  const candidates = listed.filter((posting) => {
    const outside =
      (states && posting.state && !states.has(posting.state)) ||
      (posting.place && !isWnyLocationText(posting.place));
    if (outside) {
      outOfScopeCount += 1;
    }
    return !outside;
  });
  if (candidates.length > maxJobs) {
    truncated = true;
    failures.push(
      collectorFailure(
        new CollectorError(
          `Sitemap names ${candidates.length} postings in scope; read the first ${maxJobs}`,
          "truncated",
        ),
        "listing",
        config.sitemapUrl,
      ),
    );
  }

  const inReach = candidates.slice(0, maxJobs);
  // A failed sitemap lists nothing, which says nothing about its postings.
  const knownOutside =
    (sourceTotal === null ? null : config.outsidePostings?.skip(inReach)) ??
    new Set<string>();
  for (const { url, id, place } of inReach) {
    if (knownOutside.has(url)) {
      continue;
    }
    let posting: RawJobPosting | undefined;
    try {
      const response = await fetchTextWithStatus(url, {
        ...request,
        headers: {
          Accept: "text/html, application/xhtml+xml",
          ...options.headers,
        },
      });
      pagesFetched += 1;
      posting = extractJsonLdJobPostingsWithEvidence(response.text, url, {
        ...config,
        source,
        organizationMismatchAction: "quarantine",
      }).jobs[0];
    } catch (error) {
      detailFailures.push(collectorFailure(error, "detail", url, id));
      continue;
    }
    if (!posting) {
      noPostingCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      // Preserve the employer's requisition casing when its URL is lowercase.
      externalId:
        posting.externalId?.toLowerCase() === id.toLowerCase()
          ? posting.externalId
          : id,
      employer: source.organization ?? posting.employer ?? null,
      url,
      applicationUrl: url,
      location: posting.location ?? place,
      opportunityKind: config.opportunityKind ?? "job",
      postedAt: /^\d{4}-\d{2}-\d{2}/u.exec(posting.postedAt ?? "")?.[0] ?? null,
      deadline: /^\d{4}-\d{2}-\d{2}/u.exec(posting.deadline ?? "")?.[0] ?? null,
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
  result.knownOutsideCount = knownOutside.size;
  result.evidence = {
    sourceTotal,
    outOfScopeCount,
    notes: [
      `Sitemap postings whose page no longer carries a JobPosting: ${noPostingCount}.`,
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

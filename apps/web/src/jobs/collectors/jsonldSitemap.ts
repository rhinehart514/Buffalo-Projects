import { decodeHtmlEntities } from "@buffalo/schema";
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

const postingPagesConfig = {
  /**
   * A posting page's path. Named group `id` is the posting's id; optional
   * groups `place` and `state` (slugs, `amherst` and `ny`) place it.
   */
  jobPathPattern: z.string(),
  /** Two-letter state slugs a placed posting must be in, e.g. `["ny"]`. */
  states: strings.optional(),
  maxJobs: count.optional(),
};

const jsonLdSitemapConfig = {
  /** The sitemap listing posting pages, on the employer's own site. */
  sitemapUrl: z.string(),
  ...postingPagesConfig,
};

/**
 * A hiring system whose public board is a page of links, one per posting, and
 * whose posting pages carry a JobPosting. A new system of this shape needs
 * settings, not code: `LINKED_BOARDS` in `finder/boards.ts` lists them.
 */
const jsonLdListConfig = {
  /** The board's own page. */
  listUrl: z.string(),
  /** The query name that turns the page, when the board has more than one. */
  pageParam: z.string().optional(),
  ...postingPagesConfig,
};

type JsonLdSitemapCollectorConfig = CollectorConfig<typeof jsonLdSitemapConfig>;

export const jsonLdSitemapCollector = defineCollector({
  name: "jsonld-sitemap",
  config: jsonLdSitemapConfig,
  collect: collectJsonLdSitemapJobsResult,
});

type JsonLdListCollectorConfig = CollectorConfig<typeof jsonLdListConfig>;

export const jsonLdListCollector = defineCollector({
  name: "jsonld-list",
  config: jsonLdListConfig,
  collect: collectJsonLdListJobsResult,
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
  return postingsAt(
    xmlChildren(root, "url").map((entry) => ({
      address: xmlChildText(entry, "loc"),
      lastmod: xmlChildText(entry, "lastmod"),
    })),
    origin,
    pattern,
  );
}

/** The posting pages among a site's addresses, in order, deduped by id. */
function postingsAt(
  listed: readonly { address: string | null; lastmod: string | null }[],
  origin: string,
  pattern: RegExp,
): SitemapPosting[] {
  const seen = new Set<string>();
  const postings: SitemapPosting[] = [];
  for (const { address, lastmod } of listed) {
    const url = canonicalUrl(address);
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
      lastmod,
      place: town && state ? `${town}, ${state.toUpperCase()}` : null,
    });
  }
  return postings;
}

/** Where a board names its postings, and what reading that took. */
interface Listing {
  postings: SitemapPosting[];
  pagesFetched: number;
  httpStatus: number | null;
}

export async function collectJsonLdSitemapJobsResult(
  config: JsonLdSitemapCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const { sitemapUrl } = config;
  return collectPostingPages(
    { ...config, listing: sitemapUrl, kind: "sitemap" },
    options,
    async (request, origin, pattern) => {
      const response = await fetchTextWithStatus(sitemapUrl, {
        ...request,
        headers: { Accept: "application/xml, text/xml", ...options.headers },
      });
      return {
        postings: sitemapPostings(response.text, origin, pattern),
        pagesFetched: 1,
        httpStatus: response.status,
      };
    },
  );
}

const MAX_LIST_PAGES = 20;
const HREF = /<a\b[^>]*\bhref\s*=\s*["']([^"'<>]+)["']/giu;

export async function collectJsonLdListJobsResult(
  config: JsonLdListCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const { listUrl, pageParam } = config;
  return collectPostingPages(
    { ...config, listing: listUrl, kind: "list" },
    options,
    async (request, origin, pattern) => {
      const postings = new Map<string, SitemapPosting>();
      let httpStatus: number | null = null;
      let page = 1;
      for (; page <= MAX_LIST_PAGES; page += 1) {
        const url = new URL(listUrl);
        if (pageParam && page > 1) {
          url.searchParams.set(pageParam, String(page));
        }
        const response = await fetchTextWithStatus(url.toString(), {
          ...request,
          headers: {
            Accept: "text/html, application/xhtml+xml",
            ...options.headers,
          },
        });
        httpStatus = response.status;
        const before = postings.size;
        const found = postingsAt(
          [...response.text.matchAll(HREF)].map((match) => {
            const link = new URL(decodeHtmlEntities(match[1]!), url);
            // Tracking parameters are not part of a posting's address.
            return { address: `${link.origin}${link.pathname}`, lastmod: null };
          }),
          origin,
          pattern,
        );
        for (const posting of found) {
          postings.set(posting.id, posting);
        }
        if (!pageParam || postings.size === before) {
          return {
            postings: [...postings.values()],
            pagesFetched: page,
            httpStatus,
          };
        }
      }
      throw new CollectorError(
        `The board runs past ${MAX_LIST_PAGES} pages`,
        "truncated",
      );
    },
  );
}

async function collectPostingPages(
  config: CollectorConfig<typeof postingPagesConfig> & {
    listing: string;
    kind: "sitemap" | "list";
  },
  options: CollectorFetchOptions,
  readListing: (
    request: CollectorFetchOptions,
    origin: string,
    pattern: RegExp,
  ) => Promise<Listing>,
): Promise<CollectorResult> {
  const listing = new URL(config.listing);
  if (listing.protocol !== "https:") {
    throw new Error(`Invalid ${config.kind}: ${config.listing}`);
  }
  const origin = listing.origin;
  const pattern = new RegExp(config.jobPathPattern, "u");
  const source = buildSource(
    config,
    config.kind === "sitemap"
      ? `jsonld-sitemap:${listing.hostname}`
      : `jsonld-list:${config.listing}`,
    config.kind === "sitemap" ? `${origin}/` : config.listing,
    config.kind === "sitemap" ? "Career site sitemap" : "Hosted job board",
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
    const read = await readListing(request, origin, pattern);
    pagesFetched = read.pagesFetched;
    httpStatus = read.httpStatus;
    listed = read.postings;
    sourceTotal = listed.length;
  } catch (error) {
    failures.push(collectorFailure(error, "listing", config.listing));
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
          `The ${config.kind} names ${candidates.length} postings in scope; read the first ${maxJobs}`,
          "truncated",
        ),
        "listing",
        config.listing,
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
    noPostingCount,
    notes: [
      `Listed postings whose page no longer carries a JobPosting: ${noPostingCount}.`,
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

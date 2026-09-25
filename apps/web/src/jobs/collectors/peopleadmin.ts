import type { RawJobPosting } from "../types";

import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "./http";
import {
  type CollectorFailure,
  type CollectorFetchOptions,
  type CollectorResult,
  type PeopleAdminAtomCollectorConfig,
} from "./types";
import {
  feedTimestamp,
  parseXmlDocument,
  singleLine,
  sourceTotalFromHtml,
  xmlChildText,
  xmlChildren,
} from "./xml";

/** The portal's search heading: "View Results (286)". */
const SEARCH_TOTAL_PATTERN = /View Results\s*\(\s*([\d,]+)\s*\)/i;

function linkHref(entry: Element, rel: string): string | null {
  const link = xmlChildren(entry, "link").find(
    (element) => (element.getAttribute("rel") ?? "alternate") === rel,
  );
  return link?.getAttribute("href")?.trim() || null;
}

/** Canonical posting URL on the portal host plus its numeric posting ID. */
function postingIdentity(
  href: string | null,
  origin: string,
): { url: string; externalId: string } | null {
  const canonical = canonicalUrl(href, origin);
  if (!canonical) {
    return null;
  }
  const parsed = new URL(canonical);
  const externalId = /^\/postings\/(\d+)\/?$/.exec(parsed.pathname)?.[1];
  return parsed.origin === origin && externalId
    ? { url: `${parsed.origin}/postings/${externalId}`, externalId }
    : null;
}

/**
 * PeopleAdmin applicant-portal Atom feed. Portals currently return every open
 * posting in one feed and ignore `page`; `rel="next"` is still followed when
 * present. Completeness is the entry count matching "View Results (N)".
 */
export async function collectPeopleAdminAtomJobsResult(
  config: PeopleAdminAtomCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = new URL(config.siteUrl).origin;
  const feedUrl = `${origin}/postings/search.atom`;
  const searchUrl = `${origin}/postings/search`;
  const source = buildSource(
    config,
    `peopleadmin:${new URL(origin).host}`,
    searchUrl,
    "PeopleAdmin Atom feed",
  );
  const maxPages = boundedInteger(config.maxPages, 5, 20);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const failures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let nextUrl: string | null = feedUrl;
  let feedExhausted = false;

  while (nextUrl && pagesFetched < maxPages && jobs.length < maxJobs) {
    const pageUrl: string = nextUrl;
    let feed: Element;
    try {
      const response = await fetchTextWithStatus(pageUrl, {
        ...options,
        ...hostPolicyForUrl(feedUrl),
        headers: { Accept: "application/atom+xml", ...options.headers },
      });
      httpStatus = response.status;
      pagesFetched += 1;
      feed = parseXmlDocument(response.text).documentElement;
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(pageUrl)));
      break;
    }

    for (const entry of xmlChildren(feed, "entry")) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const identity = postingIdentity(
        linkHref(entry, "alternate") ?? xmlChildText(entry, "id"),
        origin,
      );
      if (!identity || seenIds.has(identity.externalId)) {
        continue;
      }
      seenIds.add(identity.externalId);
      jobs.push({
        source,
        externalId: identity.externalId,
        title: singleLine(xmlChildText(entry, "title")),
        employer: source.organization ?? null,
        url: identity.url,
        applicationUrl: identity.url,
        description: xmlChildText(entry, "content"),
        opportunityKind: config.opportunityKind ?? "job",
        sector: source.sector,
        sourceTier: source.sourceTier,
        postedAt: feedTimestamp(xmlChildText(entry, "published")),
      });
    }

    const next = canonicalUrl(linkHref(feed, "next"), origin);
    nextUrl = next && new URL(next).origin === origin ? next : null;
    feedExhausted = nextUrl === null;
  }

  let sourceTotal: number | null = null;
  if (failures.length === 0) {
    try {
      const response = await fetchTextWithStatus(searchUrl, {
        ...options,
        ...hostPolicyForUrl(searchUrl),
        headers: { Accept: "text/html", ...options.headers },
      });
      pagesFetched += 1;
      sourceTotal = sourceTotalFromHtml(response.text, SEARCH_TOTAL_PATTERN);
      if (sourceTotal === null) {
        failures.push({
          kind: "listing",
          code: "invalid_response",
          message: "PeopleAdmin search page did not state a result count",
          httpStatus: response.status,
          url: canonicalUrl(searchUrl),
          externalId: null,
        });
      }
    } catch (error) {
      failures.push(
        collectorFailure(error, "listing", canonicalUrl(searchUrl)),
      );
    }
  }

  const truncated =
    failures.length === 0 &&
    (!feedExhausted || (sourceTotal !== null && jobs.length < sourceTotal));
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `PeopleAdmin Atom feed returned ${jobs.length} of ${sourceTotal ?? "unknown"} postings`,
      httpStatus,
      url: canonicalUrl(feedUrl),
      externalId: null,
    });
  }
  const result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    [],
    failures,
    truncated,
  );
  result.evidence = { sourceTotal };
  return result;
}

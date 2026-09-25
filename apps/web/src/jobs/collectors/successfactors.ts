import type { RawJobPosting } from "../types";

import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  fetchTextWithStatus,
  hostPolicyForUrl,
  workModeFromText,
} from "./http";
import {
  type CollectorFailure,
  type CollectorFetchOptions,
  type CollectorResult,
  type SuccessFactorsRssCollectorConfig,
} from "./types";
import {
  feedTimestamp,
  parseXmlDocument,
  singleLine,
  sourceTotalFromHtml,
  xmlChildText,
  xmlChildren,
} from "./xml";

const RSS_PATH = "/services/rss/job/";
/** "Showing 1 to 25 of 152 Jobs" (tile layout) or "Results 1 – 25 of 84". */
const SEARCH_TOTAL_PATTERN =
  /\b(?:Showing|Results)\s+\d+\s*(?:to|–|-)\s*\d+\s+of\s+([\d,]+)/i;
/** RMK titles end with the location: "Pharmacist (Depew, NY, US, 14043)". */
const TITLE_LOCATION_PATTERN = /^(.*\S)\s*\(([^()]+)\)\s*$/;

interface SiteEndpoints {
  origin: string;
  rssUrl: string;
  searchUrl: string;
  jobPathPrefix: string;
}

function siteEndpoints(
  config: SuccessFactorsRssCollectorConfig,
  rows: number,
): SiteEndpoints {
  const site = new URL(config.siteUrl);
  const basePath = site.pathname.replace(/\/+$/, "");
  const locale = encodeURIComponent(config.locale ?? "en_US");
  return {
    origin: site.origin,
    rssUrl: `${site.origin}${RSS_PATH}?locale=${locale}&rows=${rows}`,
    searchUrl: `${site.origin}${basePath}/search/?q=&locale=${locale}`,
    jobPathPrefix: `${basePath}/job/`,
  };
}

function splitTitle(raw: string | null): {
  title: string | null;
  location: string | null;
} {
  if (!raw) {
    return { title: null, location: null };
  }
  const match = TITLE_LOCATION_PATTERN.exec(raw);
  return match?.[1] && match[2]
    ? { title: match[1], location: match[2].trim() }
    : { title: raw, location: null };
}

/** Canonical job URL (query stripped) and numeric requisition ID. */
function jobIdentity(
  link: string | null,
  endpoints: SiteEndpoints,
): { url: string; externalId: string } | null {
  const canonical = canonicalUrl(link);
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

/**
 * SAP SuccessFactors RMK career-site RSS. The feed ignores offsets but honors
 * `rows`, so one request returns the whole site; completeness is proven by
 * matching the brand-scoped item count to the search page's stated total.
 */
export async function collectSuccessFactorsRssJobsResult(
  config: SuccessFactorsRssCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const rows = boundedInteger(config.maxJobs, 1000, 2000);
  const endpoints = siteEndpoints(config, rows);
  const source = buildSource(
    config,
    `successfactors:${new URL(config.siteUrl).host}`,
    config.siteUrl,
    "SAP SuccessFactors RSS",
  );
  const failures: CollectorFailure[] = [];

  let xml: string;
  let httpStatus: number;
  try {
    const response = await fetchTextWithStatus(endpoints.rssUrl, {
      ...options,
      ...hostPolicyForUrl(endpoints.rssUrl),
      headers: {
        Accept: "application/rss+xml, application/xml",
        ...options.headers,
      },
    });
    xml = response.text;
    httpStatus = response.status;
  } catch (error) {
    failures.push(
      collectorFailure(error, "listing", canonicalUrl(endpoints.rssUrl)),
    );
    return collectorResult([], 0, null, [], failures);
  }

  let items: Element[];
  try {
    const channel = xmlChildren(
      parseXmlDocument(xml).documentElement,
      "channel",
    )[0];
    items = channel ? xmlChildren(channel, "item") : [];
  } catch (error) {
    failures.push(
      collectorFailure(error, "response", canonicalUrl(endpoints.rssUrl)),
    );
    return collectorResult([], 1, httpStatus, [], failures);
  }

  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  let outOfScopeCount = 0;
  for (const item of items) {
    const identity = jobIdentity(
      xmlChildText(item, "link") ?? xmlChildText(item, "guid"),
      endpoints,
    );
    if (!identity) {
      outOfScopeCount += 1;
      continue;
    }
    if (seenIds.has(identity.externalId)) {
      continue;
    }
    seenIds.add(identity.externalId);
    const { title, location } = splitTitle(
      singleLine(xmlChildText(item, "title")),
    );
    jobs.push({
      source,
      externalId: identity.externalId,
      title,
      employer: source.organization ?? null,
      url: identity.url,
      applicationUrl: identity.url,
      description: xmlChildText(item, "description"),
      location,
      opportunityKind: config.opportunityKind ?? "job",
      sector: source.sector,
      sourceTier: source.sourceTier,
      workMode: workModeFromText(location),
      postedAt: feedTimestamp(xmlChildText(item, "pubDate")),
    });
  }

  let sourceTotal: number | null = null;
  let pagesFetched = 1;
  try {
    const response = await fetchTextWithStatus(endpoints.searchUrl, {
      ...options,
      ...hostPolicyForUrl(endpoints.searchUrl),
      headers: { Accept: "text/html", ...options.headers },
    });
    pagesFetched += 1;
    sourceTotal = sourceTotalFromHtml(response.text, SEARCH_TOTAL_PATTERN);
    if (sourceTotal === null) {
      failures.push({
        kind: "listing",
        code: "invalid_response",
        message: "SuccessFactors search page did not state a job total",
        httpStatus: response.status,
        url: canonicalUrl(endpoints.searchUrl),
        externalId: null,
      });
    }
  } catch (error) {
    failures.push(
      collectorFailure(error, "listing", canonicalUrl(endpoints.searchUrl)),
    );
  }

  const feedFull = items.length >= rows;
  const truncated =
    feedFull || (sourceTotal !== null && jobs.length < sourceTotal);
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `SuccessFactors RSS returned ${jobs.length} of ${sourceTotal ?? "unknown"} jobs${feedFull ? ` (feed filled the ${rows}-row bound)` : ""}`,
      httpStatus,
      url: canonicalUrl(endpoints.rssUrl),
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
  result.evidence = { sourceTotal, outOfScopeCount };
  return result;
}

import { z } from "zod";

import type { RawJobPosting } from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import {
  arrayValue,
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  isGoneDetail,
  locationInput,
  recordValue,
  safeImageReference,
  stringField,
  stringValue,
  trimEndSlash,
  workModeFromText,
} from "./http";
import { DEFAULT_MAX_PAGES, type CollectorResult } from "./types";
import { parseXmlDocument, xmlChildText, xmlChildren } from "./xml";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJson,
  fetchJsonWithStatus,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText, mayBeWnyListing } from "@/places/geography";

const workdayConfig = {
  host: z.string(),
  tenant: z.string(),
  board: z.string(),
  locale: z.string().optional(),
  searchText: z.string().optional(),
  appliedFacets: z.record(z.string(), strings).optional(),
  pageSize: count.optional(),
  maxPages: count.optional(),
  maxJobs: count.optional(),
  includeDetails: z.boolean().optional(),
  /**
   * "sitemap" reads the board's robots-listed sitemap instead of the search,
   * for tenants whose search answers with a bot challenge.
   */
  discovery: z.enum(["search", "sitemap"]).optional(),
  /**
   * Tenants that name locations after their own buildings ("Hospital",
   * "Carlton House"): the address each such name stands for.
   */
  siteLocations: z.record(z.string(), z.string()).optional(),
};

export type WorkdayCollectorConfig = CollectorConfig<typeof workdayConfig>;

export const workdayCollector = defineCollector({
  name: "workday-cxs",
  config: workdayConfig,
  collect: collectWorkdayJobsResult,
  lane: "workday",
  listingScope: mayBeWnyListing,
});

function workdaySearchUrl(config: WorkdayCollectorConfig): string {
  return `${trimEndSlash(config.host)}/wday/cxs/${encodeURIComponent(
    config.tenant,
  )}/${encodeURIComponent(config.board)}/jobs`;
}

function workdayDetailEndpoint(
  config: WorkdayCollectorConfig,
  externalPath: string,
): string {
  return `${trimEndSlash(config.host)}/wday/cxs/${encodeURIComponent(
    config.tenant,
  )}/${encodeURIComponent(config.board)}${externalPath}`;
}

function workdayLocale(config: WorkdayCollectorConfig): string {
  return stringValue(config.locale) ?? "en-US";
}

function workdayPublicUrl(
  config: WorkdayCollectorConfig,
  externalPath: string | null,
  externalUrl: string | null,
): string | null {
  const fromDetail = canonicalUrl(externalUrl);
  if (fromDetail) {
    return fromDetail;
  }
  if (!externalPath) {
    return null;
  }

  return canonicalUrl(
    `${trimEndSlash(config.host)}/${workdayLocale(config)}/${config.board}${externalPath}`,
  );
}

function workdayExternalId(
  row: Record<string, unknown>,
  externalPath: string | null,
): string | null {
  const bulletFields = arrayValue(row["bulletFields"]);
  for (const field of bulletFields) {
    const text =
      typeof field === "string"
        ? stringValue(field)
        : stringField(recordValue(field), "value", "text", "label");
    const requisition = text?.match(
      /\b(?:REQ[_-]?|JR-?|R-?|J-?)\d{3,}\b/i,
    )?.[0];
    if (requisition) {
      return requisition;
    }
  }

  const firstBullet = bulletFields
    .map((field) =>
      typeof field === "string"
        ? stringValue(field)
        : stringField(recordValue(field), "value", "text", "label"),
    )
    .find((field): field is string => field !== null);
  return firstBullet ?? externalPath?.split("/").filter(Boolean).at(-1) ?? null;
}

/** "Buffalo, NY", "Buffalo, NY (14221)", "Toronto, ON": a city and a region. */
const PLACE_PATTERN = /^[^,]+,\s*[A-Z]{2}\b/;

function workdayPayloadInfo(payload: unknown): Record<string, unknown> | null {
  const record = recordValue(payload);
  return recordValue(record?.["jobPostingInfo"]) ?? record;
}

function workdayRawPosting(
  config: WorkdayCollectorConfig,
  source: ReturnType<typeof buildSource>,
  row: Record<string, unknown>,
  detail: Record<string, unknown> | null,
): RawJobPosting {
  const externalPath = stringField(row, "externalPath");
  const detailPath = externalPath ?? stringField(detail, "externalPath");
  const detailUrl = stringField(detail, "externalUrl", "externalURL");
  const url = workdayPublicUrl(config, detailPath, detailUrl);
  const title =
    stringField(detail, "title", "jobTitle") ?? stringField(row, "title");
  const primaryLocation = stringField(detail, "location");
  // Some tenants use a work arrangement ("Hybrid Career") as the primary
  // location and list the real place under additionalLocations; a posting
  // open at several offices is placed at its WNY one.
  const places = [
    primaryLocation,
    ...arrayValue(detail?.["additionalLocations"]).map(stringValue),
  ].flatMap((candidate) => {
    if (candidate === null) {
      return [];
    }
    const site = config.siteLocations?.[candidate];
    if (site) {
      return [site];
    }
    return PLACE_PATTERN.test(candidate) ? [candidate] : [];
  });
  const placeLocation = places.find(isWnyLocationText) ?? places[0] ?? null;
  const detailLocation =
    locationInput(placeLocation) ??
    locationInput(detail?.["location"]) ??
    locationInput(detail?.["locations"]) ??
    locationInput(row["locationsText"]) ??
    locationInput(row["location"]);
  const typeText =
    stringField(detail, "timeType", "jobType", "employmentType") ??
    stringField(row, "timeType", "jobType");
  const explicitWorkMode =
    workModeFromText(detail?.["remoteType"]) ??
    workModeFromText(primaryLocation) ??
    workModeFromText(detailLocation);
  const externalId = workdayExternalId(row, detailPath);
  const image = safeImageReference(
    detail?.["image"] ??
      detail?.["imageUrl"] ??
      row["image"] ??
      row["imageUrl"],
    url ?? source.sourceUrl ?? undefined,
    source.sourceUrl,
  );

  return {
    source,
    externalId,
    title,
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    image,
    description: stringField(detail, "jobDescription", "description"),
    location: detailLocation,
    pay: stringField(detail, "salary", "salaryRange", "compensation", "pay"),
    opportunityKind: config.opportunityKind ?? "job",
    sector: source.sector,
    sourceTier: source.sourceTier,
    workMode: explicitWorkMode,
    employmentType: employmentTypeFromText(typeText),
    // postedOn is relative display text ("Posted 30+ Days Ago"); the detail's
    // startDate and endDate are the posting's calendar dates.
    postedAt: calendarDate(stringField(detail, "startDate", "postedDate")),
    deadline: calendarDate(
      stringField(detail, "endDate", "closingDate", "closeDate"),
    ),
  };
}

function calendarDate(value: string | null): string | null {
  return value && /^\d{4}-\d{2}-\d{2}/u.test(value) ? value : null;
}

async function fetchWorkdayDetail(
  config: WorkdayCollectorConfig,
  externalPath: string,
  options: CollectorFetchOptions,
): Promise<Record<string, unknown> | null> {
  const payload = await fetchJson<unknown>(
    workdayDetailEndpoint(config, externalPath),
    {
      ...options,
      ...hostPolicyForUrl(workdayDetailEndpoint(config, externalPath)),
      headers: {
        Accept: "application/json",
        "Accept-Language": workdayLocale(config),
        ...options.headers,
      },
    },
  );
  return workdayPayloadInfo(payload);
}

/** A public Workday posting URL: tenant.wdN.myworkdayjobs.com/[locale/]board/job/... */
const WORKDAY_POSTING_URL =
  /^(https:\/\/([a-z0-9-]+)\.wd\d+\.myworkdayjobs\.com)\/(?:[a-z]{2}-[A-Z]{2}\/)?([^/?#]+)(\/job\/[^?#]+)/u;

/**
 * One posting read the way the collector reads it: the tenant's CXS detail
 * endpoint, mapped by the same code. Null when the URL is not a Workday
 * posting; a removed posting throws the endpoint's HTTP 404.
 */
export async function fetchWorkdayPosting(
  url: string,
  options: CollectorFetchOptions = {},
): Promise<RawJobPosting | null> {
  const match = WORKDAY_POSTING_URL.exec(url);
  if (!match?.[1] || !match[2] || !match[3] || !match[4]) {
    return null;
  }
  const config: WorkdayCollectorConfig = {
    host: match[1],
    tenant: match[2],
    board: match[3],
  };
  const externalPath = match[4];
  const detail = await fetchWorkdayDetail(config, externalPath, options);
  const source = buildSource(
    config,
    `workday:${config.tenant}:${config.board}`,
    workdaySearchUrl(config),
    "Workday CXS",
  );
  return workdayRawPosting(config, source, { externalPath }, detail);
}

/** The board's sitemap, the one each tenant's robots.txt names for crawlers. */
export function workdaySitemapUrl(config: WorkdayCollectorConfig): string {
  return `${trimEndSlash(config.host)}/${workdayLocale(config)}/${config.board}/siteMap.xml`;
}

/**
 * The posting paths a board's sitemap lists, as "/job/{place}/{title}_{req}",
 * with the place the path names ("Buffalo-NY" reads "Buffalo, NY").
 */
export function workdaySitemapPostings(
  xml: string,
  config: WorkdayCollectorConfig,
): { externalPath: string; place: string | null }[] {
  const root = parseXmlDocument(xml).documentElement;
  if (root.localName !== "urlset") {
    throw new CollectorError(
      `Workday sitemap root was <${root.localName}>, not <urlset>`,
      "invalid_response",
    );
  }
  const marker = `/${config.board}/job/`;
  const paths = new Map<string, string | null>();
  for (const entry of xmlChildren(root, "url")) {
    const loc = xmlChildText(entry, "loc");
    const at = loc?.indexOf(marker) ?? -1;
    if (!loc || at < 0) {
      continue;
    }
    const externalPath = loc
      .slice(at + config.board.length + 1)
      .split(/[?#]/u)[0]!;
    const segment = externalPath.split("/")[2] ?? "";
    const city = /^(.+)-([A-Z]{2})$/u.exec(segment);
    paths.set(
      externalPath,
      city ? `${city[1]!.replaceAll("-", " ")}, ${city[2]}` : null,
    );
  }
  return [...paths].map(([externalPath, place]) => ({ externalPath, place }));
}

/**
 * Discovery for tenants whose search answers with a Cloudflare bot challenge
 * (since 2026-11-16): the board's sitemap, which robots.txt lists for
 * crawlers, then each posting's CXS detail, the same read the search path
 * makes. The search is never sent. A sitemap need not list every opening, so
 * the read is partial: openings it leaves out are not taken as closed.
 */
async function collectWorkdaySitemapJobs(
  config: WorkdayCollectorConfig,
  source: ReturnType<typeof buildSource>,
  options: CollectorFetchOptions,
): Promise<CollectorResult> {
  const sitemapUrl = workdaySitemapUrl(config);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 1000);
  let postings: { externalPath: string; place: string | null }[];
  let httpStatus: number;
  try {
    const response = await fetchTextWithStatus(sitemapUrl, {
      ...options,
      ...hostPolicyForUrl(sitemapUrl),
      headers: { Accept: "application/xml, text/xml", ...options.headers },
    });
    httpStatus = response.status;
    postings = workdaySitemapPostings(response.text, config);
  } catch (error) {
    return collectorResult(
      [],
      0,
      null,
      [],
      [collectorFailure(error, "listing", canonicalUrl(sitemapUrl))],
    );
  }

  // A path that names a place outside WNY is skipped before its detail is
  // read; one that names none ("Hybrid-Career") is read and placed by detail.
  const inScope = postings.filter(
    ({ place }) => place === null || isWnyLocationText(place),
  );
  const jobs: RawJobPosting[] = [];
  const detailFailures: CollectorFailure[] = [];
  for (const { externalPath } of inScope.slice(0, maxJobs)) {
    const externalId = workdayExternalId({}, externalPath);
    try {
      const detail = await fetchWorkdayDetail(config, externalPath, options);
      // The search row's first bullet is the requisition id; the detail
      // carries the same one, so a job keeps its id whichever way it was found.
      const requisition = stringField(detail, "jobReqId");
      jobs.push(
        workdayRawPosting(
          config,
          source,
          { externalPath, bulletFields: requisition ? [requisition] : [] },
          detail,
        ),
      );
    } catch (error) {
      detailFailures.push({
        ...collectorFailure(
          error,
          "detail",
          canonicalUrl(workdayDetailEndpoint(config, externalPath)),
          externalId,
        ),
        kind: "detail",
      });
    }
  }

  const failures: CollectorFailure[] = [
    {
      kind: "listing",
      code: "truncated",
      message: `Workday search is challenged; read ${Math.min(inScope.length, maxJobs)} WNY postings from the ${postings.length} the board's sitemap lists, which need not be every opening`,
      httpStatus,
      url: canonicalUrl(sitemapUrl),
      externalId: null,
    },
  ];
  const result = collectorResult(
    jobs,
    1 + Math.min(inScope.length, maxJobs),
    httpStatus,
    detailFailures,
    failures,
    true,
  );
  result.evidence = {
    sourceTotal: null,
    outOfScopeCount: postings.length - inScope.length,
    partialReasons: ["sitemap discovery"],
  };
  return result;
}

export async function collectWorkdayJobsResult(
  config: WorkdayCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const sourceUrl =
    stringValue(config.source?.sourceUrl) ??
    stringValue(config.sourceUrl) ??
    workdaySearchUrl(config);
  const source = buildSource(
    config,
    `workday:${config.tenant}:${config.board}`,
    sourceUrl,
    "Workday CXS",
  );
  if (config.discovery === "sitemap") {
    return {
      ...(await collectWorkdaySitemapJobs(config, source, options)),
      verifiedSitemap: true,
    };
  }
  const pageSize = boundedInteger(config.pageSize, 20, 100);
  const maxPages = boundedInteger(config.maxPages, DEFAULT_MAX_PAGES, 50);
  const maxJobs = boundedInteger(config.maxJobs, pageSize * maxPages, 1000);
  const includeDetails = config.includeDetails ?? true;
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const detailFailures: CollectorFailure[] = [];
  const failures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let offset = 0;
  // Some tenants report `total` only on the first page and 0 afterwards.
  let sourceTotal: number | null = null;
  let exhausted = false;
  let outOfScopeCount = 0;

  for (let page = 0; page < maxPages && jobs.length < maxJobs; page += 1) {
    let payload: unknown;
    try {
      const response = await fetchJsonWithStatus<unknown>(
        workdaySearchUrl(config),
        {
          ...options,
          ...hostPolicyForUrl(workdaySearchUrl(config)),
          method: "POST",
          headers: {
            Accept: "application/json",
            // Some tenants (GEICO) answer the search with HTTP 500 when the
            // language is fetch's default "*".
            "Accept-Language": workdayLocale(config),
            "Content-Type": "application/json",
            ...options.headers,
          },
          body: JSON.stringify({
            appliedFacets: config.appliedFacets ?? {},
            limit: pageSize,
            offset,
            searchText: config.searchText ?? "",
          }),
        },
      );
      payload = response.data;
      httpStatus = response.status;
      pagesFetched += 1;
    } catch (error) {
      failures.push(
        collectorFailure(
          error,
          "listing",
          canonicalUrl(workdaySearchUrl(config)),
        ),
      );
      break;
    }
    const response = recordValue(payload);
    const rows = arrayValue(response?.["jobPostings"])
      .map(recordValue)
      .filter((row): row is Record<string, unknown> => row !== null);
    const reportedTotal = response?.["total"];
    if (
      sourceTotal === null &&
      Number.isInteger(reportedTotal) &&
      Number(reportedTotal) >= 0
    ) {
      sourceTotal = Number(reportedTotal);
    }
    if (rows.length === 0) {
      exhausted = true;
      break;
    }

    for (const row of rows) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const rowPath = stringField(row, "externalPath");
      const rowId = workdayExternalId(row, rowPath);
      const dedupeKey = rowId ?? rowPath;
      if (!dedupeKey || seenIds.has(dedupeKey)) {
        continue;
      }
      seenIds.add(dedupeKey);
      const locationsText = stringField(row, "locationsText");
      if (
        config.listingInScope &&
        !config.listingInScope(
          (locationsText && config.siteLocations?.[locationsText]) ??
            locationsText,
        )
      ) {
        outOfScopeCount += 1;
        continue;
      }

      let detail: Record<string, unknown> | null = null;
      if (includeDetails && rowPath) {
        try {
          detail = await fetchWorkdayDetail(config, rowPath, options);
        } catch (error) {
          const failure = collectorFailure(
            error,
            "detail",
            canonicalUrl(workdayDetailEndpoint(config, rowPath)),
            rowId,
          );
          detailFailures.push({ ...failure, kind: "detail" });
          if (isGoneDetail(failure)) {
            continue;
          }
          detail = null;
        }
      }
      jobs.push(workdayRawPosting(config, source, row, detail));
    }

    offset += pageSize;
    if (
      rows.length < pageSize ||
      (sourceTotal !== null && offset >= sourceTotal)
    ) {
      exhausted = true;
      break;
    }
  }

  const truncated = failures.length === 0 && !exhausted;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `Workday listing stopped at ${jobs.length + outOfScopeCount} of ${sourceTotal ?? "unknown"} jobs (page or job bound)`,
      httpStatus,
      url: canonicalUrl(workdaySearchUrl(config)),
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

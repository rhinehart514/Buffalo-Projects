import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  locationInput,
  stringValue,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import { type CollectorResult } from "./types";
import {
  feedTimestamp,
  parseXmlDocument,
  xmlChildText,
  xmlChildren,
} from "./xml";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJsonWithStatus,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

const icimsPortalConfig = {
  /** Classic iCIMS portal origin, e.g. `https://canisiusuniversity-puzzlehr.icims.com`. */
  portalUrl: z.string(),
  maxJobs: count.optional(),
};

export type IcimsPortalCollectorConfig = CollectorConfig<
  typeof icimsPortalConfig
>;

export const icimsPortalCollector = defineCollector({
  name: "icims-portal",
  config: icimsPortalConfig,
  collect: collectIcimsPortalJobsResult,
});

const icimsCareerSiteConfig = {
  /** iCIMS career-site (Attract) origin, e.g. `https://careers.ctg.com`. */
  siteUrl: z.string(),
  /** Search filters sent with every `/api/jobs` page, e.g. `{ state: "New York" }`. */
  query: z.record(z.string(), z.string()).optional(),
  /** Requested as the search `limit`; career sites serve at most 100. */
  pageSize: count.optional(),
  maxJobs: count.optional(),
};

export type IcimsCareerSiteCollectorConfig = CollectorConfig<
  typeof icimsCareerSiteConfig
>;

export const icimsCareerSiteCollector = defineCollector({
  name: "icims-career-site",
  config: icimsCareerSiteConfig,
  collect: collectIcimsCareerSiteJobsResult,
});

/** Classic portal job pages: `/jobs/{id}/{slug}/job`. */
const PORTAL_JOB_PATH = /^\/jobs\/(\d+)\/[^/]+\/job$/;

function sitemapJobUrls(
  xml: string,
  origin: string,
): { url: string; externalId: string }[] {
  const root = parseXmlDocument(xml).documentElement;
  if (root.localName !== "urlset") {
    throw new CollectorError(
      `iCIMS sitemap root was <${root.localName}>, not <urlset>`,
      "invalid_response",
    );
  }
  const jobs = new Map<string, string>();
  for (const entry of xmlChildren(root, "url")) {
    const url = canonicalUrl(xmlChildText(entry, "loc"));
    if (!url) {
      continue;
    }
    const parsed = new URL(url);
    const id = PORTAL_JOB_PATH.exec(parsed.pathname)?.[1];
    if (id && parsed.origin === origin && !jobs.has(id)) {
      jobs.set(id, `${parsed.origin}${parsed.pathname}`);
    }
  }
  return [...jobs].map(([externalId, url]) => ({ url, externalId }));
}

/**
 * Some portals stamp every page with a `datePosted` of the moment the page
 * was read, minus whole years (Calspan, read 2026-10-23T21:11:28Z, said
 * 2024-10-23T21:11:28.968Z). Such a date is not when the job was posted.
 */
export function isStampedPostingDate(
  postedAt: string | null | undefined,
  readAt: Date,
): boolean {
  const posted = postedAt ? new Date(postedAt) : null;
  if (!posted || Number.isNaN(posted.valueOf())) {
    return false;
  }
  const years = readAt.getUTCFullYear() - posted.getUTCFullYear();
  if (years < 1) {
    return false;
  }
  const shifted = new Date(posted);
  shifted.setUTCFullYear(posted.getUTCFullYear() + years);
  return Math.abs(shifted.getTime() - readAt.getTime()) < 60 * 60 * 1000;
}

/**
 * Classic iCIMS portal (`*.icims.com`). Portals disallow `/jobs/search` in
 * robots.txt but publish every open job in `/sitemap.xml`, so the sitemap is
 * the inventory and each job page's JobPosting JSON-LD is the posting. A job
 * page without JSON-LD is a detail failure; the run is then partial.
 * `validThrough` is iCIMS's administrative expiry, not an application
 * deadline, so it is dropped.
 */
export async function collectIcimsPortalJobsResult(
  config: IcimsPortalCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = new URL(config.portalUrl).origin;
  const sitemapUrl = `${origin}/sitemap.xml`;
  const source = buildSource(
    config,
    `icims:${new URL(origin).host}`,
    origin,
    "iCIMS",
  );
  const maxJobs = boundedInteger(config.maxJobs, 1000, 1000);

  let entries: { url: string; externalId: string }[];
  let httpStatus: number;
  try {
    const response = await fetchTextWithStatus(sitemapUrl, {
      ...options,
      ...hostPolicyForUrl(sitemapUrl),
      headers: { Accept: "application/xml, text/xml", ...options.headers },
    });
    httpStatus = response.status;
    entries = sitemapJobUrls(response.text, origin);
  } catch (error) {
    return collectorResult(
      [],
      0,
      null,
      [],
      [collectorFailure(error, "listing", canonicalUrl(sitemapUrl))],
    );
  }

  const jobs: RawJobPosting[] = [];
  const detailFailures: CollectorFailure[] = [];
  for (const entry of entries.slice(0, maxJobs)) {
    // `in_iframe=1` serves the job page body, where the JSON-LD lives.
    const pageUrl = `${entry.url}?in_iframe=1`;
    try {
      const response = await fetchTextWithStatus(pageUrl, {
        ...options,
        ...hostPolicyForUrl(pageUrl),
        headers: { Accept: "text/html", ...options.headers },
      });
      const [posting] = extractJsonLdJobPostingsWithEvidence(
        response.text,
        entry.url,
        { ...config, source },
      ).jobs;
      if (!posting) {
        throw new CollectorError(
          "iCIMS job page carried no JobPosting JSON-LD",
          "invalid_response",
          response.status,
        );
      }
      jobs.push({
        ...posting,
        externalId: entry.externalId,
        url: entry.url,
        applicationUrl: entry.url,
        postedAt: isStampedPostingDate(posting.postedAt, new Date())
          ? null
          : posting.postedAt,
        deadline: null,
      });
    } catch (error) {
      detailFailures.push({
        ...collectorFailure(error, "detail", entry.url, entry.externalId),
        kind: "detail",
      });
    }
  }

  const truncated = entries.length > maxJobs;
  const failures: CollectorFailure[] = truncated
    ? [
        {
          kind: "listing",
          code: "truncated",
          message: `iCIMS sitemap lists ${entries.length} jobs; read the first ${maxJobs}`,
          httpStatus,
          url: canonicalUrl(sitemapUrl),
          externalId: null,
        },
      ]
    : [];
  const result = collectorResult(
    jobs,
    1 + Math.min(entries.length, maxJobs),
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = { sourceTotal: entries.length };
  return result;
}

const careerSiteJobSchema = z.object({
  slug: z.string().min(1),
  req_id: z.string().nullish(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  city: z.string().nullish(),
  state: z.string().nullish(),
  postal_code: z.string().nullish(),
  country_code: z.string().nullish(),
  location_name: z.string().nullish(),
  employment_type: z.string().nullish(),
  posted_date: z.string().nullish(),
});
type CareerSiteJob = z.infer<typeof careerSiteJobSchema>;
const careerSitePageSchema = z.object({
  jobs: z.array(z.object({ data: z.unknown() })),
  totalCount: z.number().int().nonnegative(),
});

function careerSitePosting(
  config: IcimsCareerSiteCollectorConfig,
  source: ReturnType<typeof buildSource>,
  origin: string,
  job: CareerSiteJob,
): RawJobPosting {
  const url = canonicalUrl(`${origin}/jobs/${encodeURIComponent(job.slug)}`);
  const employmentType = employmentTypeFromText(job.employment_type);
  return {
    source,
    externalId: stringValue(job.req_id) ?? job.slug,
    title: stringValue(job.title),
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    description: stringValue(job.description),
    location: job.city
      ? locationInput({
          city: job.city,
          region: job.state,
          postalCode: job.postal_code,
          country: job.country_code,
        })
      : stringValue(job.location_name),
    opportunityKind:
      config.opportunityKind ?? opportunityKindFromEmployment(employmentType),
    sector: source.sector,
    sourceTier: source.sourceTier,
    employmentType,
    postedAt: feedTimestamp(stringValue(job.posted_date)),
  };
}

/**
 * iCIMS career site (Attract, e.g. careers.ctg.com). Pages the site's public
 * `/api/jobs` JSON, which carries the full description text, and proves
 * completeness against its `totalCount`. `query` narrows the search at the
 * source (e.g. to one state) so place names elsewhere cannot leak in.
 */
export async function collectIcimsCareerSiteJobsResult(
  config: IcimsCareerSiteCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = new URL(config.siteUrl).origin;
  const searchUrl = `${origin}/api/jobs`;
  const source = buildSource(
    config,
    `icims-career-site:${new URL(origin).host}`,
    origin,
    "iCIMS career site",
  );
  const pageSize = boundedInteger(config.pageSize, 100, 100);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 1000);
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const failures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;

  for (let page = 1; jobs.length < maxJobs; page += 1) {
    const pageUrl = `${searchUrl}?${new URLSearchParams({
      ...config.query,
      page: String(page),
      limit: String(pageSize),
    })}`;
    let rows: { data: unknown }[];
    try {
      const response = await fetchJsonWithStatus<unknown>(pageUrl, {
        ...options,
        ...hostPolicyForUrl(pageUrl),
        headers: { Accept: "application/json", ...options.headers },
      });
      httpStatus = response.status;
      pagesFetched += 1;
      const parsed = careerSitePageSchema.safeParse(response.data);
      if (!parsed.success) {
        throw new CollectorError(
          "iCIMS career-site search omitted jobs or totalCount",
          "invalid_response",
          response.status,
        );
      }
      sourceTotal ??= parsed.data.totalCount;
      rows = parsed.data.jobs;
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(pageUrl)));
      break;
    }

    // Rows that fail the schema are skipped and surface as a count shortfall.
    for (const row of rows) {
      const job = careerSiteJobSchema.safeParse(row.data);
      if (
        !job.success ||
        seenIds.has(job.data.slug) ||
        jobs.length >= maxJobs
      ) {
        continue;
      }
      seenIds.add(job.data.slug);
      jobs.push(careerSitePosting(config, source, origin, job.data));
    }

    if (rows.length < pageSize || page * pageSize >= (sourceTotal ?? 0)) {
      break;
    }
  }

  const truncated =
    failures.length === 0 && sourceTotal !== null && jobs.length < sourceTotal;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `iCIMS career-site search stopped at ${jobs.length} of ${sourceTotal} jobs`,
      httpStatus,
      url: canonicalUrl(searchUrl),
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

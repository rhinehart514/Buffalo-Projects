/**
 * Target's own careers site (corporate.target.com): the search its job page
 * calls, `POST /api/jobsearch`, lists fifteen postings a page within a
 * distance of a point, with the total. Each posting's page
 * (`/jobs/w03/55/...`) carries a schema.org JobPosting with the full text.
 * robots.txt allows both. The posting's `requisitionid` is the Workday
 * requisition id (R0000460355), so the source that used to read Target's
 * Workday board keeps its job ids.
 */
import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import { parsedJson } from "./embeddedJson";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  isGoneDetail,
  locationInput,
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

const targetConfig = {
  /** `https://corporate.target.com`. */
  siteUrl: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  /** Search radius, in the kilometers the site's search takes. */
  maxDistanceKm: z.number().positive(),
  maxPages: count.optional(),
};

export type TargetCollectorConfig = CollectorConfig<typeof targetConfig>;

export const targetCollector = defineCollector({
  name: "target-job-search",
  config: targetConfig,
  collect: collectTargetJobsResult,
});

const text = z.string().trim().nullish().catch(null);
const documentSchema = z.object({
  requisitionid: z.string().min(1),
  title: text,
  url: z.string().min(1),
  city: text,
  state: text,
  stateabbreviated: text,
  address1: text,
  zipcode: text,
  scheduletype: text,
  dateposted: text,
});
type TargetDocument = z.infer<typeof documentSchema>;

const searchSchema = z.object({
  count: z.number().int().nonnegative(),
  results: z.array(z.object({ document: z.unknown() })),
});

/** One search page: the total and the postings it lists. */
export function targetSearchPage(body: string): {
  total: number;
  documents: TargetDocument[];
} {
  const parsed = parsedJson(body, searchSchema);
  if (!parsed) {
    throw new CollectorError(
      "Target job search answered without count and results",
      "invalid_response",
    );
  }
  return {
    total: parsed.count,
    documents: parsed.results.flatMap(({ document }) => {
      const row = documentSchema.safeParse(document);
      return row.success ? [row.data] : [];
    }),
  };
}

/**
 * A date as `YYYY-MM-DD`. Target writes validThrough as "12/10/2026"
 * (month first, as its US pages do); other values keep their ISO date.
 */
export function calendarDay(value: string | null | undefined): string | null {
  const iso = /^\d{4}-\d{2}-\d{2}/u.exec(value ?? "")?.[0];
  if (iso) {
    return iso;
  }
  const us = /^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(value?.trim() ?? "");
  return us ? `${us[3]}-${us[1]}-${us[2]}` : null;
}

/** "Buffalo, NY": the posting's own city and state, for the WNY check. */
export function targetPlace(row: TargetDocument): string {
  return [row.city, row.stateabbreviated ?? row.state]
    .filter(Boolean)
    .join(", ");
}

export async function collectTargetJobsResult(
  config: TargetCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const site = new URL(config.siteUrl);
  if (site.protocol !== "https:") {
    throw new Error(`Invalid Target site: ${config.siteUrl}`);
  }
  const origin = site.origin;
  const searchUrl = `${origin}/api/jobsearch`;
  const source = buildSource(
    config,
    `target:${site.hostname}`,
    `${origin}/careers/job-search`,
    "Target careers",
  );
  const policy = { ...options, ...hostPolicyForUrl(origin) };
  const maxPages = boundedInteger(config.maxPages, 30, 100);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listed = new Map<string, TargetDocument>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let total: number | null = null;

  // Postings with equal scores can trade places between page reads; a pass
  // that sees fewer than the total pages through once more.
  listing: for (let pass = 0; pass < 2; pass += 1) {
    for (let page = 1; page <= maxPages; page += 1) {
      const body = new URLSearchParams({
        currentPage: String(page),
        q: "",
        state: "",
        lat: String(config.latitude),
        lon: String(config.longitude),
        maxdistance: String(config.maxDistanceKm),
      });
      let result: ReturnType<typeof targetSearchPage>;
      try {
        const response = await fetchTextWithStatus(searchUrl, {
          ...policy,
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
            ...options.headers,
          },
          body: body.toString(),
        });
        pagesFetched += 1;
        httpStatus = response.status;
        result = targetSearchPage(response.text);
      } catch (error) {
        failures.push(collectorFailure(error, "listing", searchUrl));
        break listing;
      }
      total ??= result.total;
      for (const row of result.documents) {
        listed.set(row.requisitionid, row);
      }
      if (result.documents.length === 0 || listed.size >= total) {
        break;
      }
    }
    if (listed.size >= (total ?? 0)) {
      break;
    }
  }
  const truncated = failures.length === 0 && listed.size < (total ?? 0);
  if (truncated) {
    failures.push(
      collectorFailure(
        new CollectorError(
          `Target job search showed ${listed.size} of ${total ?? "unknown"} postings`,
          "truncated",
        ),
        "listing",
        searchUrl,
      ),
    );
  }

  const jobs: RawJobPosting[] = [];
  let outOfScopeCount = 0;
  let noPostingCount = 0;
  for (const row of listed.values()) {
    if (!isWnyLocationText(targetPlace(row))) {
      outOfScopeCount += 1;
      continue;
    }
    const url = canonicalUrl(row.url, origin);
    if (!url || new URL(url).origin !== origin) {
      outOfScopeCount += 1;
      continue;
    }
    let posting: RawJobPosting | undefined;
    try {
      const response = await fetchTextWithStatus(url, {
        ...policy,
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
      detailFailures.push(
        collectorFailure(error, "detail", url, row.requisitionid),
      );
      continue;
    }
    if (!posting) {
      noPostingCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: row.requisitionid,
      title: posting.title ?? row.title,
      employer: source.organization ?? null,
      url,
      applicationUrl: url,
      location:
        posting.location ??
        locationInput({
          address: row.address1,
          city: row.city,
          region: row.stateabbreviated ?? row.state,
          postalCode: row.zipcode,
        }),
      employmentType:
        posting.employmentType ?? employmentTypeFromText(row.scheduletype),
      postedAt: calendarDay(posting.postedAt ?? row.dateposted),
      deadline: calendarDay(posting.deadline),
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
    notes: [
      `Postings whose page carries no JobPosting: ${noPostingCount}.`,
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

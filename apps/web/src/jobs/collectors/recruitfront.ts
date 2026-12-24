import { JSDOM } from "jsdom";
import { z } from "zod";

import { normalizeLocation } from "../normalize";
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
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { findWnyMunicipality } from "@/places/wnyMunicipalities";

const recruitFrontConfig = {
  /**
   * Any RecruitFront tenant origin, e.g. `https://ktufsd.recruitfront.com`.
   * Every tenant's `/JobBoard` lists the openings of all RecruitFront
   * districts in New York.
   */
  boardUrl: z.string(),
  /** Tenant subdomains (districts and BOCES) whose openings are kept. */
  tenants: strings,
  maxJobs: count.optional(),
};

export type RecruitFrontCollectorConfig = CollectorConfig<
  typeof recruitFrontConfig
>;

export const recruitFrontCollector = defineCollector({
  name: "recruitfront-board",
  config: recruitFrontConfig,
  collect: collectRecruitFrontJobsResult,
});

/**
 * RecruitFront, the applicant system many New York school districts and
 * BOCES use. Every tenant's public `/JobBoard` page lists the open postings
 * of all RecruitFront tenants in one table (district, title link, job number,
 * pay scale, zip). Each posting page carries one schema.org JobPosting.
 * One read of the board covers every configured district; the district
 * named in each posting's JSON-LD is its employer.
 */

export interface RecruitFrontBoardRow {
  tenant: string;
  externalId: string;
  url: string;
  district: string;
  title: string;
  payScale: string | null;
}

const POSTING_HREF =
  /^https:\/\/([a-z0-9-]+)\.recruitfront\.com\/JobPosting(?:\.aspx)?\?JID=(\d+)$/iu;

function cellText(element: Element | null | undefined): string {
  return (element?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

/** Rows of the shared board table (`#MainContent_g`). */
export function recruitFrontBoardRows(html: string): RecruitFrontBoardRow[] {
  const { document } = new JSDOM(html).window;
  const rows: RecruitFrontBoardRow[] = [];
  for (const row of document.querySelectorAll("#MainContent_g tbody tr")) {
    const cells = [...row.querySelectorAll("td")];
    const link = cells[1]?.querySelector("a");
    const match = POSTING_HREF.exec(link?.getAttribute("href")?.trim() ?? "");
    if (!match || cells.length < 4) {
      continue;
    }
    const tenant = (match[1] ?? "").toLowerCase();
    const externalId = match[2] ?? "";
    rows.push({
      tenant,
      externalId,
      // The posting page's own canonical address (the .aspx form redirects).
      url: `https://${tenant}.recruitfront.com/JobPosting?JID=${externalId}`,
      district: cellText(cells[0]),
      title: cellText(link),
      payScale: cellText(cells[3]) || null,
    });
  }
  return rows;
}

/**
 * A pay-scale cell with a dollar amount, in the district's own words. The
 * posting page's "Salary/Pay Scale" field holds the same words.
 */
export function recruitFrontStatedPay(payScale: string | null): string | null {
  return payScale && /\$\s?\d/u.test(payScale) ? payScale : null;
}

/**
 * Reads the shared board once, keeps the configured tenants' postings, and
 * reads each posting page's JobPosting JSON-LD. A posting whose page places
 * it in a town outside Western New York (a BOCES that spans counties) is
 * left out.
 */
export async function collectRecruitFrontJobsResult(
  config: RecruitFrontCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const boardUrl = `${new URL(config.boardUrl).origin}/JobBoard`;
  const source = buildSource(
    config,
    `recruitfront:${new URL(boardUrl).host}`,
    boardUrl,
    "RecruitFront job board",
  );
  const tenants = new Set(
    config.tenants.map((tenant) => tenant.trim().toLowerCase()),
  );
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const jobs: RawJobPosting[] = [];
  let httpStatus: number | null = null;
  let pagesFetched = 0;
  let rows: RecruitFrontBoardRow[] = [];
  try {
    const response = await fetchTextWithStatus(boardUrl, {
      ...options,
      ...hostPolicyForUrl(boardUrl),
      headers: { Accept: "text/html", ...options.headers },
    });
    httpStatus = response.status;
    pagesFetched += 1;
    if (!/id=['"]MainContent_g['"]/u.test(response.text)) {
      throw new Error("RecruitFront board did not include its posting table");
    }
    rows = recruitFrontBoardRows(response.text);
  } catch (error) {
    failures.push(collectorFailure(error, "listing", canonicalUrl(boardUrl)));
    return collectorResult([], pagesFetched, httpStatus, [], failures);
  }

  const inScope = rows.filter((row) => tenants.has(row.tenant));
  const seen = new Set<string>();
  let outsideRegion = 0;
  for (const row of inScope) {
    if (jobs.length >= maxJobs || seen.has(row.url)) {
      continue;
    }
    seen.add(row.url);
    let posting: RawJobPosting | null = null;
    try {
      const page = await fetchTextWithStatus(row.url, {
        ...options,
        ...hostPolicyForUrl(row.url),
        headers: { Accept: "text/html", ...options.headers },
      });
      pagesFetched += 1;
      posting =
        extractJsonLdJobPostingsWithEvidence(page.text, row.url, {
          ...config,
          // Each posting names its own district; the source is the board.
          organization: null,
          source: { ...source, organization: null },
          opportunityKind: config.opportunityKind ?? "job",
        }).jobs[0] ?? null;
      if (!posting) {
        throw new Error("RecruitFront posting page had no JobPosting JSON-LD");
      }
    } catch (error) {
      detailFailures.push({
        ...collectorFailure(error, "detail", row.url, row.externalId),
        kind: "detail",
      });
      continue;
    }
    const { city } = normalizeLocation(posting.location);
    if (city && !findWnyMunicipality(city)) {
      outsideRegion += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: row.externalId,
      title: posting.title ?? row.title,
      employer: posting.employer ?? row.district,
      url: row.url,
      applicationUrl: row.url,
      pay: posting.pay ?? recruitFrontStatedPay(row.payScale),
      sector: source.sector,
      sourceTier: source.sourceTier,
    });
  }

  const truncated = inScope.length > maxJobs;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `RecruitFront listed ${inScope.length} postings for configured districts; read ${jobs.length}`,
      httpStatus,
      url: canonicalUrl(boardUrl),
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
  result.evidence = {
    sourceTotal: inScope.length,
    outOfScopeCount: rows.length - inScope.length + outsideRegion,
  };
  return result;
}

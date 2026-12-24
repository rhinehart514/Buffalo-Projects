import { JSDOM } from "jsdom";
import { z } from "zod";

import type { RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
} from "./http";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

/**
 * The CivicPlus (CivicEngage) Job Postings module: one server-rendered
 * Jobs.aspx page that lists every open posting, grouped by category. The
 * full description loads through an ASP.NET postback, so only the list is
 * read: title, category, posted date and closing date, as the page states
 * them. The list's teaser text is cut mid-sentence and is not kept.
 */
const civicPlusJobsConfig = {
  /** The module page, e.g. https://www.wyomingcountyny.gov/Jobs.aspx. */
  jobsUrl: z.string(),
  /**
   * Categories to read, by the module's category id (the `cat99` section),
   * each with the employer that posts there (null: the source organization).
   * Absent, every category is read for the source organization. Present,
   * unlisted categories (exam notices, community postings) are left out.
   */
  categories: z.record(z.string(), z.string().nullable()).optional(),
  /** Where the postings are, as the employer names it ("Batavia, NY"). */
  location: z.string(),
  maxJobs: count.optional(),
};

export type CivicPlusJobsCollectorConfig = CollectorConfig<
  typeof civicPlusJobsConfig
>;

export const civicPlusJobsCollector = defineCollector({
  name: "civicplus-jobs",
  config: civicPlusJobsConfig,
  collect: collectCivicPlusJobsResult,
});

interface CivicPlusRow {
  id: string;
  categoryId: string;
  category: string;
  title: string;
  href: string;
  postedAt: string | null;
  deadline: string | null;
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "November 9, 2026" (time ignored) as "2026-11-09"; anything else null. */
export function civicPlusDate(text: string | null | undefined): string | null {
  const match = /([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/u.exec(text ?? "");
  const month = MONTHS.indexOf(match?.[1]?.toLowerCase() ?? "") + 1;
  if (!match || month === 0) {
    return null;
  }
  return `${match[3]}-${String(month).padStart(2, "0")}-${match[2]?.padStart(2, "0")}`;
}

function text(element: Element | null | undefined): string {
  return (element?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

/** Every posting row of a Jobs.aspx page, in page order. */
export function civicPlusRows(html: string): CivicPlusRow[] {
  const { document } = new JSDOM(html).window;
  const rows: CivicPlusRow[] = [];
  for (const listing of document.querySelectorAll('div.listing[id^="cat"]')) {
    const categoryId = listing.id.slice("cat".length);
    const category = text(listing.querySelector("h2"));
    for (const job of listing.querySelectorAll("div.job")) {
      const link = job.querySelector('h3 a[id^="jobTitle_"]');
      const id = link?.id.slice("jobTitle_".length);
      const href = link?.getAttribute("href");
      if (!link || !id || !href) {
        continue;
      }
      // "Posted October 20, 2026 | Closes December 2, 2026 5:00 PM" or
      // "Posted November 4, 2026 8:00 AM | Open Until Filled".
      const stated = [...job.querySelectorAll("span")]
        .map((span) => text(span))
        .find((value) => value.startsWith("Posted "));
      const [posted, closes] = (stated ?? "").split("|");
      rows.push({
        id,
        categoryId,
        category,
        title: text(link),
        href,
        postedAt: civicPlusDate(posted),
        deadline: /^\s*Closes\b/u.test(closes ?? "")
          ? civicPlusDate(closes)
          : null,
      });
    }
  }
  return rows;
}

export async function collectCivicPlusJobsResult(
  config: CivicPlusJobsCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const jobsUrl = config.jobsUrl;
  const source = buildSource(
    config,
    `civicplus:${new URL(jobsUrl).hostname}`,
    jobsUrl,
    "CivicPlus Job Postings",
  );
  const maxJobs = boundedInteger(config.maxJobs, 500, 2000);
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  let httpStatus: number | null = null;
  let pagesFetched = 0;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let truncated = false;
  try {
    const response = await fetchTextWithStatus(jobsUrl, {
      ...options,
      ...hostPolicyForUrl(jobsUrl),
      headers: { ...options.headers, Accept: "text/html" },
    });
    httpStatus = response.status;
    pagesFetched = 1;
    if (!response.text.includes("jobsListingContent")) {
      throw new CollectorError(
        "Page is not a CivicPlus Job Postings listing",
        "invalid_response",
        response.status,
      );
    }
    const seen = new Set<string>();
    const rows = civicPlusRows(response.text).filter((row) => {
      if (seen.has(row.id)) {
        return false;
      }
      seen.add(row.id);
      return true;
    });
    const inScope = rows.filter(
      (row) =>
        !config.categories || config.categories[row.categoryId] !== undefined,
    );
    outOfScopeCount = rows.length - inScope.length;
    sourceTotal = inScope.length;
    truncated = inScope.length > maxJobs;
    for (const row of inScope.slice(0, maxJobs)) {
      const url = canonicalUrl(new URL(row.href, jobsUrl).href);
      jobs.push({
        source,
        externalId: row.id,
        title: row.title,
        employer:
          config.categories?.[row.categoryId] ?? source.organization ?? null,
        url,
        applicationUrl: url,
        location: config.location,
        description: null,
        pay: null,
        opportunityKind: config.opportunityKind ?? "job",
        postedAt: row.postedAt,
        deadline: row.deadline,
      });
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", jobsUrl));
  }
  return {
    ...collectorResult(jobs, pagesFetched, httpStatus, [], failures, truncated),
    evidence: {
      sourceTotal,
      outOfScopeCount,
      notes: [
        "List page only: the description loads by postback, so it stays null; pay is not on the list.",
      ],
    },
  };
}

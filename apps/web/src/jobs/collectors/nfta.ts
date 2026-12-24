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
  employmentTypeFromText,
} from "./http";
import { blockText, cellText } from "./pageText";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

/**
 * The Niagara Frontier Transportation Authority's job notices
 * (jobs.nfta.com): one server-rendered list page, then one notice page per
 * posting. Each notice marks itself up with schema.org microdata (title,
 * datePosted, validThrough, an address) and states its pay in an "Hourly
 * Rate" or "Salary" row, which is kept in the Authority's own words.
 */
const nftaConfig = {
  /** The list page, https://jobs.nfta.com/jobPosts.aspx. */
  listUrl: z.string(),
  maxJobs: count.optional(),
};

export type NftaCollectorConfig = CollectorConfig<typeof nftaConfig>;

export const nftaCollector = defineCollector({
  name: "nfta-job-notices",
  config: nftaConfig,
  collect: collectNftaJobsResult,
});

export interface NftaListing {
  id: string;
  href: string;
}

/** Notice ids on the list page, in page order, each once. */
export function nftaListings(html: string): NftaListing[] {
  const { document } = new JSDOM(html).window;
  const seen = new Set<string>();
  const listings: NftaListing[] = [];
  for (const link of document.querySelectorAll('a[href*="job.aspx?id="]')) {
    const href = link.getAttribute("href") ?? "";
    const id = /[?&]id=(\d+)/iu.exec(href)?.[1];
    if (id && !seen.has(id)) {
      seen.add(id);
      listings.push({ id, href });
    }
  }
  return listings;
}

export interface NftaNotice {
  title: string;
  titleDescription: string | null;
  jobNumber: string | null;
  postedAt: string | null;
  deadline: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  pay: string | null;
  hours: string | null;
  description: string | null;
}

/** "10/13/2026" or "10/31/26" as "2026-10-13"; "Until Filled" and the rest null. */
export function nftaDate(value: string | null | undefined): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/u.exec(
    (value ?? "").trim(),
  );
  if (!match) {
    return null;
  }
  const year = match[3]?.length === 2 ? `20${match[3]}` : match[3];
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The cell beside the notice table's heading that matches `label`. */
function field(document: Document, label: RegExp): string | null {
  for (const heading of document.querySelectorAll("#table_job_notice th")) {
    if (label.test(cellText(heading))) {
      return cellText(heading.nextElementSibling) || null;
    }
  }
  return null;
}

function meta(document: Document, property: string): string | null {
  return (
    document
      .querySelector(`meta[itemprop="${property}"]`)
      ?.getAttribute("content")
      ?.trim() || null
  );
}

/** One notice page's stated fields; null when it is not an NFTA notice. */
export function nftaNotice(html: string): NftaNotice | null {
  const { document } = new JSDOM(html).window;
  const title = cellText(document.querySelector('[itemprop="name"]'));
  if (!title || !document.querySelector("#table_job_notice")) {
    return null;
  }
  const sections = [...document.querySelectorAll('div[id^="ctl00_phMain_div"]')]
    .map((section) => blockText(section))
    .filter(Boolean);
  return {
    title,
    titleDescription: field(document, /^title description/iu),
    jobNumber: field(document, /^job number/iu),
    postedAt: nftaDate(
      cellText(document.querySelector('[itemprop="datePosted"]')),
    ),
    deadline: nftaDate(
      cellText(document.querySelector('[itemprop="validThrough"]')),
    ),
    city: meta(document, "addressLocality"),
    region: meta(document, "addressRegion"),
    postalCode: meta(document, "postalCode"),
    pay: field(document, /^(hourly rate|salary)/iu),
    hours: field(document, /^hours/iu),
    description: sections.length > 0 ? sections.join("\n\n") : null,
  };
}

/**
 * A banner headline ("*PAID CDL TRAINING* GUARANTEED 40 WORKED HOURS") sits
 * where the title goes; the notice's own title description names the job.
 */
function noticeTitle(notice: NftaNotice): string {
  if (notice.title.startsWith("*")) {
    return notice.titleDescription ?? notice.jobNumber ?? notice.title;
  }
  return notice.title;
}

export async function collectNftaJobsResult(
  config: NftaCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const listUrl = config.listUrl;
  const source = buildSource(
    config,
    `nfta:${new URL(listUrl).hostname}`,
    listUrl,
    "NFTA job notices",
  );
  const request = {
    ...options,
    ...hostPolicyForUrl(listUrl),
    headers: { ...options.headers, Accept: "text/html" },
  };
  const maxJobs = boundedInteger(config.maxJobs, 200, 500);
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let httpStatus: number | null = null;
  let pagesFetched = 0;
  let sourceTotal: number | null = null;
  let truncated = false;
  try {
    const response = await fetchTextWithStatus(listUrl, request);
    httpStatus = response.status;
    pagesFetched = 1;
    const listings = nftaListings(response.text);
    if (
      listings.length === 0 &&
      !/no\s+(current\s+)?(job\s+)?(openings|postings|opportunities)/iu.test(
        response.text,
      )
    ) {
      // A changed page would silently read as "no openings".
      throw new CollectorError(
        "NFTA job list shows no notices and no statement that there are none",
        "invalid_response",
        response.status,
      );
    }
    sourceTotal = listings.length;
    truncated = listings.length > maxJobs;
    for (const listing of listings.slice(0, maxJobs)) {
      const url = canonicalUrl(new URL(listing.href, listUrl).href);
      if (!url) {
        continue;
      }
      try {
        const detail = await fetchTextWithStatus(url, request);
        pagesFetched += 1;
        const notice = nftaNotice(detail.text);
        if (!notice) {
          throw new CollectorError(
            `NFTA notice ${listing.id} is not a job notice page`,
            "invalid_response",
            detail.status,
          );
        }
        jobs.push({
          source,
          externalId: listing.id,
          title: noticeTitle(notice),
          employer: source.organization ?? null,
          url,
          applicationUrl: url,
          location: {
            city: notice.city,
            region: notice.region,
            postalCode: notice.postalCode,
            country: "US",
          },
          description: notice.description,
          // The Authority's own wording, e.g. "$25.84 STARTING - $32.30 FULL".
          pay: notice.pay,
          opportunityKind: config.opportunityKind ?? "job",
          employmentType: employmentTypeFromText(notice.hours),
          postedAt: notice.postedAt,
          deadline: notice.deadline,
        });
      } catch (error) {
        detailFailures.push(collectorFailure(error, "detail", url, listing.id));
      }
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", listUrl));
  }
  return {
    ...collectorResult(
      jobs,
      pagesFetched,
      httpStatus,
      detailFailures,
      failures,
      truncated,
    ),
    evidence: {
      sourceTotal,
      notes: [
        "Notice pages carry no state-wide posting id, so the list's own id is the identity.",
      ],
    },
  };
}

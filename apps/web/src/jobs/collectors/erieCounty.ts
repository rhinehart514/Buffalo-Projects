import { JSDOM } from "jsdom";
import { z } from "zod";

import type { RawCompensationInput, RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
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
 * Erie County's civil-service "Job Postings" table (www3.erie.gov): one
 * server-rendered list, with each row's title, department, worksite, pay
 * and dates as the County states them. A row links either to the County's
 * own notice page (read for its description) or to the County's NEOGOV
 * board, which is linked as the place to apply and never read. Rows that
 * point at other employers (the Medical Center, the Community College, the
 * Library, the Water Authority) are left out; each of those is its own
 * employer.
 */
const erieCountyConfig = {
  /** The list page, https://www3.erie.gov/employment/job-postings. */
  listUrl: z.string(),
  maxJobs: count.optional(),
};

export type ErieCountyCollectorConfig = CollectorConfig<
  typeof erieCountyConfig
>;

export const erieCountyCollector = defineCollector({
  name: "erie-county-job-postings",
  config: erieCountyConfig,
  collect: collectErieCountyJobsResult,
});

export interface ErieCountyRow {
  /** The County notice's slug, or the NEOGOV posting number. */
  id: string;
  /** True when the notice page is the County's own, so it can be read. */
  noticeOnCounty: boolean;
  url: string;
  examType: string | null;
  title: string;
  department: string | null;
  location: string | null;
  salary: string | null;
  postedAt: string | null;
  deadline: string | null;
}

const NOTICE_PATH = /^\/employment\/posting\/([a-z0-9-]+)\/?$/iu;
const NEOGOV_PATH = /^\/careers\/erieco\/jobs\/(\d+)(?:\/|$)/iu;

function dateOf(cell: Element | undefined): string[] {
  return [...(cell?.querySelectorAll("time[datetime]") ?? [])].flatMap(
    (time) => {
      const day = /^\d{4}-\d{2}-\d{2}/u.exec(
        time.getAttribute("datetime") ?? "",
      )?.[0];
      return day ? [day] : [];
    },
  );
}

/**
 * Every County-employer row of the Job Postings table, in page order, and
 * the number of rows left out because they name another employer.
 */
export function erieCountyRows(
  html: string,
  listUrl: string,
): { rows: ErieCountyRow[]; otherEmployers: number } {
  const { document } = new JSDOM(html).window;
  const table = document.querySelector("table.cols-6, table");
  const headings = [...(table?.querySelectorAll("thead th") ?? [])].map(
    (cell) => cellText(cell).toLowerCase(),
  );
  const column = (name: string) =>
    headings.findIndex((heading) => heading.includes(name));
  const [typeAt, titleAt, deptAt, placeAt, salaryAt, dateAt] = [
    "exam type",
    "title",
    "department",
    "location",
    "salary",
    "deadline",
  ].map(column);
  if ([titleAt, deptAt, placeAt, salaryAt, dateAt].some((at) => at === -1)) {
    throw new CollectorError(
      "Erie County job table no longer has its title, department, location, salary and deadline columns",
      "invalid_response",
    );
  }
  const rows: ErieCountyRow[] = [];
  const seen = new Set<string>();
  let otherEmployers = 0;
  for (const tr of table?.querySelectorAll("tbody tr") ?? []) {
    const cells = [...tr.children];
    const link = cells[titleAt ?? 0]?.querySelector("a[href]");
    const href = link?.getAttribute("href");
    if (!link || !href) {
      continue;
    }
    const target = new URL(href, listUrl);
    const notice =
      target.hostname === new URL(listUrl).hostname
        ? NOTICE_PATH.exec(target.pathname)?.[1]
        : undefined;
    const neogov =
      target.hostname === "www.governmentjobs.com"
        ? NEOGOV_PATH.exec(target.pathname)?.[1]
        : undefined;
    const id = notice ?? neogov;
    if (!id) {
      otherEmployers += 1;
      continue;
    }
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    // The page-local query ("?page=3&pagetype=transferJobs") is not the posting.
    const url = neogov
      ? `https://www.governmentjobs.com${target.pathname}`
      : target.origin + target.pathname;
    const days = dateOf(cells[dateAt ?? 0]);
    const text = (at: number | undefined) =>
      (at !== undefined && at >= 0 ? cellText(cells[at]) : "") || null;
    rows.push({
      id,
      noticeOnCounty: notice !== undefined,
      url,
      examType: text(typeAt),
      title: cellText(link),
      department: text(deptAt),
      location: text(placeAt),
      salary: text(salaryAt),
      postedAt: days[0] ?? null,
      deadline: days[1] ?? null,
    });
  }
  return { rows, otherEmployers };
}

/** The description a County notice page carries, as lines of text. */
export function erieCountyNoticeText(html: string): string | null {
  const { document } = new JSDOM(html).window;
  const body = document.querySelector(".field--name-field-description");
  return body ? blockText(body) || null : null;
}

/**
 * The County's own pay wording. "Salaries Vary" and the like state no pay. A
 * lone "Starting $43,370" is a floor, so it is kept as a minimum rather than
 * as the exact pay; a range reads as written.
 */
export function erieCountyPay(salary: string | null): RawCompensationInput {
  if (!salary || !/\d/u.test(salary)) {
    return null;
  }
  const amounts = [...salary.matchAll(/\$\s*(\d[\d,]*(?:\.\d+)?)/gu)];
  const floor = /^(?:starting|from|minimum)\b/iu.test(salary);
  if (amounts.length !== 1 || !floor) {
    return salary;
  }
  const period = /\b(?:annual(?:ly)?|year(?:ly)?)\b/iu.test(salary)
    ? "year"
    : /\bhour(?:ly)?\b/iu.test(salary)
      ? "hour"
      : undefined;
  return {
    original: salary,
    min: Number((amounts[0]?.[1] ?? "").replace(/,/gu, "")),
    max: null,
    period,
  };
}

export async function collectErieCountyJobsResult(
  config: ErieCountyCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const listUrl = config.listUrl;
  const source = buildSource(
    config,
    `erie-county:${new URL(listUrl).hostname}`,
    listUrl,
    "Erie County civil service job postings",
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
  let outOfScopeCount = 0;
  let truncated = false;
  try {
    const response = await fetchTextWithStatus(listUrl, request);
    httpStatus = response.status;
    pagesFetched = 1;
    const { rows, otherEmployers } = erieCountyRows(response.text, listUrl);
    outOfScopeCount = otherEmployers;
    sourceTotal = rows.length;
    truncated = rows.length > maxJobs;
    for (const row of rows.slice(0, maxJobs)) {
      let description: string | null = null;
      if (row.noticeOnCounty) {
        try {
          const detail = await fetchTextWithStatus(row.url, request);
          pagesFetched += 1;
          description = erieCountyNoticeText(detail.text);
        } catch (error) {
          detailFailures.push(
            collectorFailure(error, "detail", row.url, row.id),
          );
          continue;
        }
      }
      jobs.push({
        source,
        externalId: row.id,
        title: row.title,
        employer: source.organization ?? null,
        url: canonicalUrl(row.url),
        applicationUrl: canonicalUrl(row.url),
        location: row.location,
        description,
        pay: erieCountyPay(row.salary),
        opportunityKind: config.opportunityKind ?? "job",
        postedAt: row.postedAt,
        deadline: row.deadline,
      });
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
      outOfScopeCount,
      notes: [
        "Rows for other employers (Medical Center, Community College, Library, Water Authority) are left out. Postings on the County's NEOGOV board link there to apply; that board's robots.txt allows no crawler, so its pages are never read and those descriptions stay null.",
      ],
    },
  };
}

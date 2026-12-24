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
import { stateJobsDate } from "./statejobsny";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

/**
 * A county civil-service portal on MyCivilService (Discover eGov): one
 * public, server-rendered page of sections such as "Current Opportunities"
 * and "Continuous Recruitment Exams". Only the sections configured as job
 * openings are read; exam announcements are not vacancies and are left out.
 * Each posting's own text is a PDF, so the list's cells are what is kept.
 */
const myCivilServiceConfig = {
  /** The portal's opportunities page (/post/jobopps or /jobopps). */
  portalUrl: z.string(),
  /**
   * Section headings that list job openings, as the page writes them, each
   * with the employer that hires (null: the source organization, or the
   * row's own Municipality/Agency cell when the section has one).
   */
  sections: z.record(z.string(), z.string().nullable()),
  /** Where the postings are, as the portal names it ("Niagara County, NY"). */
  location: z.string(),
  maxJobs: count.optional(),
};

export type MyCivilServiceCollectorConfig = CollectorConfig<
  typeof myCivilServiceConfig
>;

export const myCivilServiceCollector = defineCollector({
  name: "mycivilservice-portal",
  config: myCivilServiceConfig,
  collect: collectMyCivilServiceJobsResult,
});

export interface MyCivilServiceRow {
  id: string;
  section: string;
  title: string;
  href: string;
  /** Cell text keyed by the column heading, lower-cased. */
  cells: Record<string, string>;
}

function text(element: Element | null | undefined): string {
  return (element?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

const ANNOUNCEMENT_LINK = 'a[href*="/show_a"]';

function isSectionHeading(element: Element): boolean {
  return (
    (element.matches("div.row.banner") ||
      element.matches("h2") ||
      element.matches("h3")) &&
    !element.closest("#footer") &&
    !element.querySelector(ANNOUNCEMENT_LINK)
  );
}

/** Column cells of a grid row: its direct `col-*` children. */
function gridCells(row: Element): Element[] {
  return [...row.children].filter((child) =>
    [...child.classList].some((name) => name.startsWith("col-")),
  );
}

function rowLink(cells: Element[]): Element | null {
  for (const cell of cells) {
    const link = cell.querySelector(ANNOUNCEMENT_LINK);
    if (link) {
      return link;
    }
  }
  return null;
}

/**
 * Every announcement row on the page, under the section heading it sits
 * below. Both portal templates are read: the grid one (div.row cells under
 * a div.row.table-header) and the table one (td cells under th headings).
 */
export function myCivilServiceRows(html: string): MyCivilServiceRow[] {
  const { document } = new JSDOM(html).window;
  const content = document.querySelector("#content") ?? document.body;
  const rows: MyCivilServiceRow[] = [];
  let section = "";
  let gridLabels: string[] = [];
  for (const element of content.querySelectorAll("*")) {
    if (isSectionHeading(element)) {
      section = text(element);
      continue;
    }
    if (element.matches("div.row.table-header")) {
      const inner = element.querySelector("div.row") ?? element;
      gridLabels = gridCells(inner).map((cell) => text(cell).toLowerCase());
      continue;
    }
    let cells: Element[] = [];
    let labels: string[] = [];
    if (element.matches("tr")) {
      cells = [...element.children].filter((cell) => cell.matches("td"));
      labels = [
        ...(element.closest("table")?.querySelectorAll("th") ?? []),
      ].map((cell) => text(cell).toLowerCase());
    } else if (
      element.matches("div.row:not(.table-detail)") &&
      element.closest(".table-detail")
    ) {
      cells = gridCells(element);
      labels = gridLabels;
    }
    const link = rowLink(cells);
    const href = link?.getAttribute("href");
    const id = /\/(\d+)(?:[?#]|$)/u.exec(href ?? "")?.[1];
    if (!link || !href || !id) {
      continue;
    }
    rows.push({
      id,
      section,
      title: text(link),
      href,
      cells: Object.fromEntries(
        cells.map((cell, index) => [labels[index] ?? `${index}`, text(cell)]),
      ),
    });
  }
  return rows;
}

function cell(row: MyCivilServiceRow, pattern: RegExp): string | null {
  for (const [label, value] of Object.entries(row.cells)) {
    if (pattern.test(label) && value && !/^n\/?a$/iu.test(value)) {
      return value;
    }
  }
  return null;
}

/** Headings compared as the reader sees them: case and spacing ignored. */
function headingKey(heading: string): string {
  return heading.replace(/\s+/gu, " ").trim().toLowerCase();
}

export async function collectMyCivilServiceJobsResult(
  config: MyCivilServiceCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const portalUrl = config.portalUrl;
  const source = buildSource(
    config,
    `mycivilservice:${new URL(portalUrl).hostname}`,
    portalUrl,
    "MyCivilService portal",
  );
  const sections = new Map(
    Object.entries(config.sections).flatMap(([heading, employer]) =>
      employer === undefined ? [] : [[headingKey(heading), employer] as const],
    ),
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
    const response = await fetchTextWithStatus(portalUrl, {
      ...options,
      ...hostPolicyForUrl(portalUrl),
      headers: { ...options.headers, Accept: "text/html" },
    });
    httpStatus = response.status;
    pagesFetched = 1;
    const rows = myCivilServiceRows(response.text);
    const headings = new Set(rows.map((row) => headingKey(row.section)));
    const page = headingKey(response.text.replace(/<[^>]+>/gu, " "));
    const missing = [...sections.keys()].filter(
      (heading) => !headings.has(heading) && !page.includes(heading),
    );
    if (missing.length > 0) {
      // A renamed section would silently read as "no openings".
      throw new CollectorError(
        `MyCivilService page no longer has section(s): ${missing.join("; ")}`,
        "invalid_response",
        response.status,
      );
    }
    const seen = new Set<string>();
    const inScope: MyCivilServiceRow[] = [];
    for (const row of rows) {
      if (!sections.has(headingKey(row.section))) {
        outOfScopeCount += 1;
        continue;
      }
      if (!seen.has(row.id)) {
        seen.add(row.id);
        inScope.push(row);
      }
    }
    sourceTotal = inScope.length;
    truncated = inScope.length > maxJobs;
    for (const row of inScope.slice(0, maxJobs)) {
      const url = canonicalUrl(new URL(row.href, portalUrl).href);
      const employer =
        sections.get(headingKey(row.section)) ??
        cell(row, /municipality|agency/u) ??
        source.organization ??
        null;
      jobs.push({
        source,
        externalId: row.id,
        title: row.title,
        employer,
        url,
        applicationUrl: url,
        location: config.location,
        description: null,
        pay: cell(row, /salary/u),
        opportunityKind: config.opportunityKind ?? "job",
        postedAt: null,
        deadline: stateJobsDate(cell(row, /deadline|last date|filing/u)),
      });
    }
  } catch (error) {
    failures.push(collectorFailure(error, "listing", portalUrl));
  }
  return {
    ...collectorResult(jobs, pagesFetched, httpStatus, [], failures, truncated),
    evidence: {
      sourceTotal,
      outOfScopeCount,
      notes: [
        "Configured job-opening sections only; exam announcements excluded. Posting text is a PDF, so descriptions stay null.",
      ],
    },
  };
}

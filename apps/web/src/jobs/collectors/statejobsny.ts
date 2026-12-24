import { JSDOM } from "jsdom";

import type { RawCompensation, RawJobPosting } from "../types";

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
  employmentTypeFromText,
} from "./http";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

const stateJobsNyConfig = {
  /** StateJobsNY region checkboxes, e.g. `["5"]` for Western New York. */
  regions: strings,
  /** Vacancies outside these counties are skipped before any detail read. */
  counties: strings,
  maxJobs: count.optional(),
};

export type StateJobsNyCollectorConfig = CollectorConfig<
  typeof stateJobsNyConfig
>;

export const stateJobsNyCollector = defineCollector({
  name: "statejobsny-vacancy-table",
  config: stateJobsNyConfig,
  collect: collectStateJobsNyJobsResult,
});

/**
 * StateJobsNY (statejobs.ny.gov), the NYS Department of Civil Service's
 * vacancy board for every state agency and the state-operated SUNY campuses.
 * The public vacancy table renders every matching vacancy in one HTML page
 * (paging is client-side); each vacancy has a public detail page. One source
 * covers many employers: the hiring agency is the employer of each posting.
 */

const STATE_JOBS_ORIGIN = "https://statejobs.ny.gov";

export interface StateJobsListingRow {
  externalId: string;
  title: string;
  agency: string;
  county: string;
  postedAt: string | null;
  deadline: string | null;
}

function cellText(element: Element | null | undefined): string {
  return (element?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

/** "10/23/26" as "2026-10-23". The board prints two-digit years. */
export function stateJobsDate(value: string | null | undefined): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/u.exec(
    value?.trim() ?? "",
  );
  if (!match) {
    return null;
  }
  const year = match[3]?.length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${match[1]?.padStart(2, "0")}-${match[2]?.padStart(2, "0")}`;
}

/** Rows of the public vacancy table (`#vacancyTable`). */
export function stateJobsListingRows(html: string): StateJobsListingRow[] {
  const { document } = new JSDOM(html).window;
  const table = document.querySelector("#vacancyTable");
  if (!table) {
    return [];
  }
  const rows: StateJobsListingRow[] = [];
  for (const row of table.querySelectorAll("tbody tr")) {
    const cells = [...row.querySelectorAll("td")];
    const link = row.querySelector('a[href*="vacancyDetailsView.cfm"]');
    const id = /[?&]id=(\d+)/u.exec(link?.getAttribute("href") ?? "")?.[1];
    if (!id || cells.length < 7) {
      continue;
    }
    rows.push({
      externalId: id,
      title: cellText(link),
      postedAt: stateJobsDate(cellText(cells[3])),
      deadline: stateJobsDate(cellText(cells[4])),
      agency: cellText(cells[5]),
      county: cellText(cells[6]),
    });
  }
  return rows;
}

/**
 * The board files agencies by subject ("Mental Health, Office of"); the
 * posting names the agency as people say it ("NYS Office of Mental Health").
 * SUNY campuses keep their own names, so they match the campus's own source.
 */
export function stateAgencyName(agency: string): string {
  const name = agency.replace(/\s+/gu, " ").trim();
  if (!name) {
    return name;
  }
  const [head, ...rest] = name.split(" - ");
  const suffix = rest.length > 0 ? ` - ${rest.join(" - ")}` : "";
  const inverted =
    /^(.+), ((?:Office|Department|Division|Commission) (?:of|for)(?: the)?)$/u.exec(
      head ?? "",
    );
  const stated = /^(.+), (?:State|NYS)$/u.exec(head ?? "");
  const base = inverted
    ? `${inverted[2]} ${inverted[1]}`
    : stated
      ? (stated[1] ?? "")
      : (head ?? "");
  if (
    /\b(?:NYS|New York|Empire State|SUNY|State University|University at Buffalo|Buffalo State)\b/u.test(
      base,
    )
  ) {
    return `${base}${suffix}`;
  }
  return `NYS ${base}${suffix}`;
}

/** Each detail tab's labeled fields: `<span class="leftCol">…</span><span class="rightCol">…</span>`. */
function tabFields(tab: Element | null): Map<string, Element> {
  const fields = new Map<string, Element>();
  if (!tab) {
    return fields;
  }
  for (const row of tab.querySelectorAll("p.row")) {
    const label = cellText(row.querySelector(".leftCol"));
    const value = row.querySelector(".rightCol");
    if (label && value && !fields.has(label)) {
      fields.set(label, value);
    }
  }
  return fields;
}

/** "From $52694 to $64321 Annually"; "From $33.80 to $33.80 Hourly". */
const SALARY_RANGE =
  /^From \$([\d,]+(?:\.\d+)?) to \$([\d,]+(?:\.\d+)?) (Annually|Hourly|Daily|Weekly|Monthly)$/iu;

function salaryPeriod(word: string): RawCompensation["period"] {
  switch (word.toLowerCase()) {
    case "annually":
      return "annual";
    case "hourly":
      return "hourly";
    case "daily":
      return "daily";
    case "weekly":
      return "weekly";
    case "monthly":
      return "monthly";
    default:
      return null;
  }
}

export function stateJobsPay(text: string | null): RawCompensation | null {
  if (!text) {
    return null;
  }
  const match = SALARY_RANGE.exec(text.trim());
  if (!match) {
    // Stated pay in another shape is kept in the agency's words only.
    return /\$\s?\d/u.test(text) ? { original: text } : null;
  }
  const period = salaryPeriod(match[3] ?? "");
  return {
    original: text,
    min: Number(match[1]?.replace(/,/gu, "")),
    max: Number(match[2]?.replace(/,/gu, "")),
    period,
    currency: "USD",
    provenance: "disclosed",
  };
}

const UNKNOWN_CITY = /^(?:tbd|various|statewide|n\/?a)?$/iu;

/**
 * Agencies type the City field freely: "BUFFALO", "Hamburg, NY 14075".
 * The town alone, in title case.
 */
export function stateJobsCity(value: string | null): string | null {
  const town = value
    ?.replace(/,?\s*(?:NY|New York)\b\.?(?:\s+\d{5}(?:-\d{4})?)?\s*$/iu, "")
    .trim();
  if (!town || UNKNOWN_CITY.test(town)) {
    return null;
  }
  return town === town.toUpperCase()
    ? town
        .toLowerCase()
        .replace(
          /(^|[\s-])(\p{L})/gu,
          (_, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`,
        )
    : town;
}

export type StateJobsDetail = Pick<
  RawJobPosting,
  | "title"
  | "description"
  | "location"
  | "pay"
  | "employmentType"
  | "postedAt"
  | "deadline"
  | "opportunityKind"
> & { agency: string | null; county: string | null };

function htmlSection(heading: string, value: Element | undefined): string {
  const html = value?.innerHTML.trim();
  return html ? `<h3>${heading}</h3><p>${html}</p>` : "";
}

/**
 * What a vacancy page states. The contact tab (a named person, email and
 * phone) is never read; applicants follow the page's own instructions.
 */
export function stateJobsDetail(html: string): StateJobsDetail {
  const { document } = new JSDOM(html).window;
  const info = tabFields(document.querySelector("#information"));
  const place = tabFields(document.querySelector("#location"));
  const specifics = tabFields(document.querySelector("#jobspecifics"));
  const schedule = tabFields(document.querySelector("#schedule"));
  const header = tabFields(document.querySelector("#content"));
  const text = (map: Map<string, Element>, label: string) =>
    cellText(map.get(label)) || null;

  const county = text(place, "County");
  const city = stateJobsCity(text(place, "City"));
  const streetRow = document
    .querySelector("#location")
    ?.querySelectorAll("p.row");
  const street = streetRow
    ? [...streetRow]
        .filter((row) => {
          const label = cellText(row.querySelector(".leftCol"));
          return label === "Street Address" || label === "";
        })
        .map((row) => cellText(row.querySelector(".rightCol")))
        .filter(Boolean)
        .join(", ")
    : "";
  const state = text(place, "State") ?? "NY";
  const postalCode = text(place, "Zip Code");
  const location = city
    ? {
        address: street || null,
        city,
        region: state,
        postalCode,
        country: "US",
      }
    : county
      ? `${county} County, ${state}`
      : null;

  const appointment = text(info, "Appointment Type");
  const employment = text(info, "Employment Type");
  // A full-time temporary appointment is still temporary.
  const employmentType =
    (appointment && /temporary|seasonal/iu.test(appointment)
      ? employmentTypeFromText(appointment)
      : null) ?? employmentTypeFromText(employment);

  const facts = [
    ["Jurisdictional class", text(info, "Jurisdictional Class")],
    ["Appointment type", appointment],
    ["Salary grade", text(info, "Salary Grade")],
    ["Bargaining unit", text(info, "Bargaining Unit")],
    ["NY HELPS", text(info, "NY HELPS")],
    // "If checked, this agency allows telecommuting for this position." A
    // "No" is the agency stating the work is done on site.
    ["Telecommuting allowed?", text(schedule, "Telecommuting allowed?")],
  ]
    .filter((pair): pair is [string, string] => Boolean(pair[1]))
    .map(([label, value]) => `<li>${label}: ${escapeHtml(value)}</li>`)
    .join("");
  const description = [
    htmlSection("Duties", specifics.get("Duties Description")),
    htmlSection(
      "Minimum qualifications",
      specifics.get("Minimum Qualifications"),
    ),
    htmlSection(
      "Preferred qualifications",
      specifics.get("Preferred Qualifications"),
    ),
    htmlSection("Additional comments", specifics.get("Additional Comments")),
    facts ? `<h3>Civil service details</h3><ul>${facts}</ul>` : "",
  ].join("");

  return {
    title: text(info, "Title"),
    agency: text(info, "Agency"),
    county,
    description: description || null,
    location,
    pay: stateJobsPay(text(info, "Salary Range")),
    employmentType,
    postedAt: stateJobsDate(text(header, "Date Posted")),
    deadline: stateJobsDate(text(header, "Applications Due")),
    opportunityKind:
      text(info, "Internship") === "Yes" ? "internship" : "civil_service_job",
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;");
}

function vacancyTableUrl(regions: readonly string[]): string {
  const url = new URL("/public/vacancyTable.cfm", STATE_JOBS_ORIGIN);
  url.searchParams.set("searchResults", "Yes");
  for (const region of regions) {
    url.searchParams.set(`region${region}`, region);
  }
  return url.toString();
}

/**
 * Reads the public vacancy table for the configured regions, keeps the
 * vacancies in the configured counties, then reads each vacancy page.
 * Completeness: every kept row was read; the table has no server paging.
 */
export async function collectStateJobsNyJobsResult(
  config: StateJobsNyCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const listingUrl = vacancyTableUrl(config.regions);
  const source = buildSource(
    config,
    "statejobsny",
    listingUrl,
    "StateJobsNY vacancy table",
  );
  const counties = new Set(
    config.counties.map((county) => county.trim().toLowerCase()),
  );
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const jobs: RawJobPosting[] = [];
  let httpStatus: number | null = null;
  let pagesFetched = 0;
  let rows: StateJobsListingRow[] = [];
  try {
    const response = await fetchTextWithStatus(listingUrl, {
      ...options,
      ...hostPolicyForUrl(listingUrl),
      headers: { Accept: "text/html", ...options.headers },
    });
    httpStatus = response.status;
    pagesFetched += 1;
    if (!/id="vacancyTable"/u.test(response.text)) {
      throw new Error("StateJobsNY page did not include the vacancy table");
    }
    rows = stateJobsListingRows(response.text);
  } catch (error) {
    failures.push(collectorFailure(error, "listing", canonicalUrl(listingUrl)));
    return collectorResult([], pagesFetched, httpStatus, [], failures);
  }

  const inScope = rows.filter((row) =>
    counties.has(row.county.trim().toLowerCase()),
  );
  const seen = new Set<string>();
  for (const row of inScope) {
    if (jobs.length >= maxJobs || seen.has(row.externalId)) {
      continue;
    }
    seen.add(row.externalId);
    const url = `${STATE_JOBS_ORIGIN}/public/vacancyDetailsView.cfm?id=${row.externalId}`;
    let detail: StateJobsDetail | null = null;
    try {
      const page = await fetchTextWithStatus(url, {
        ...options,
        ...hostPolicyForUrl(url),
        headers: { Accept: "text/html", ...options.headers },
      });
      pagesFetched += 1;
      detail = stateJobsDetail(page.text);
    } catch (error) {
      detailFailures.push({
        ...collectorFailure(error, "detail", url, row.externalId),
        kind: "detail",
      });
    }
    // A detail page that fails to name its county is read from the row.
    const county = detail?.county ?? row.county;
    if (!counties.has(county.trim().toLowerCase())) {
      continue;
    }
    const agency = detail?.agency ?? row.agency;
    jobs.push({
      source,
      externalId: row.externalId,
      title: detail?.title ?? row.title,
      employer: stateAgencyName(agency),
      url,
      applicationUrl: url,
      description: detail?.description ?? null,
      location: detail?.location ?? `${row.county} County, NY`,
      pay: detail?.pay ?? null,
      employmentType: detail?.employmentType ?? null,
      opportunityKind:
        detail?.opportunityKind ??
        config.opportunityKind ??
        "civil_service_job",
      sector: source.sector,
      sourceTier: source.sourceTier,
      postedAt: detail?.postedAt ?? row.postedAt,
      deadline: detail?.deadline ?? row.deadline,
    });
  }

  const truncated = inScope.length > maxJobs;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `StateJobsNY listed ${inScope.length} in-scope vacancies; read ${jobs.length}`,
      httpStatus,
      url: canonicalUrl(listingUrl),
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
    outOfScopeCount: rows.length - inScope.length,
  };
  return result;
}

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
import { type CollectorResult } from "./types";
import {
  feedTimestamp,
  parseXmlDocument,
  singleLine,
  sourceTotalFromHtml,
  xmlChildText,
  xmlChildren,
} from "./xml";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import { type CollectorFetchOptions } from "@/lib/http/collectionTypes";

const peopleAdminAtomConfig = {
  /** Applicant-portal origin, e.g. `https://www.ubjobs.buffalo.edu`. */
  siteUrl: z.string(),
  /** Where every posting on this portal is; entries and pages carry no location. */
  location: z.string().optional(),
  /** Read each posting page for its employment type and deadline. */
  includeDetails: z.boolean().optional(),
  /** Bounds Atom `rel="next"` pages; current portals return one page. */
  maxPages: count.optional(),
  maxJobs: count.optional(),
};

export type PeopleAdminAtomCollectorConfig = CollectorConfig<
  typeof peopleAdminAtomConfig
>;

export const peopleAdminAtomCollector = defineCollector({
  name: "peopleadmin-atom",
  config: peopleAdminAtomConfig,
  collect: collectPeopleAdminAtomJobsResult,
});

/** The portal's search heading: "View Results (286)". */
const SEARCH_TOTAL_PATTERN = /View Results\s*\(\s*([\d,]+)\s*\)/i;

function linkHref(entry: Element, rel: string): string | null {
  const link = xmlChildren(entry, "link").find(
    (element) => (element.getAttribute("rel") ?? "alternate") === rel,
  );
  return link?.getAttribute("href")?.trim() || null;
}

/**
 * Posting-page fields that state the employment type, most specific first.
 * Buffalo State's "Appointment Type: Temporary" outranks "FTE: Full-Time": a
 * full-time temporary appointment is still temporary.
 */
const EMPLOYMENT_TYPE_FIELDS = ["Appointment Type", "Job Type", "FTE"];

/** UB labels the posting date "Posted"; Buffalo State, "Posting Date". */
const POSTED_DATE_FIELDS = ["Posted", "Posting Date"];

/**
 * A salary field that is only a dollar amount or range with an optional
 * period: "$60,000", "$48,000 - $50,000", "$17.35 per hour". Anything else
 * ("Competitive", "$4,500 per 3 credit hour course") is not a rate.
 */
const SALARY_PATTERN =
  /^\$\s?[\d,]+(?:\.\d{2})?(?:\s*(?:-|–|to)\s*\$?\s?[\d,]+(?:\.\d{2})?)?(?:\s*(?:per|\/|an?)\s*(?:hour|hr|year|yr|annum))?\.?$/iu;

/** A salary field with a nonzero dollar amount, whatever else it says. */
const NON_RATE_PAY = /\$\s?(?!0+(?:\.0+)?(?!\d))\d/u;

/** A posting page's labeled fields: `<th>Job Type</th><td>Full-Time</td>`. */
export function postingFields(html: string): Map<string, string> {
  const fields = new Map<string, string>();
  const text = (value: string) =>
    value
      .replace(/<[^>]+>/gu, " ")
      .replace(/&amp;/gu, "&")
      .replace(/&nbsp;/gu, " ")
      .replace(/\s+/gu, " ")
      .trim();
  for (const match of html.matchAll(
    /<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gu,
  )) {
    const label = text(match[1] ?? "");
    const value = text(match[2] ?? "");
    if (label && value && !fields.has(label)) {
      fields.set(label, value);
    }
  }
  return fields;
}

/** "10/31/2026" as "2026-10-31". */
function usDate(value: string | undefined): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/u.exec(value ?? "");
  return match
    ? `${match[3]}-${match[1]?.padStart(2, "0")}-${match[2]?.padStart(2, "0")}`
    : null;
}

type PostingPageFacts = Pick<
  RawJobPosting,
  "employmentType" | "deadline" | "postedAt" | "pay"
>;

/**
 * What a posting page states that its Atom entry does not. The feed's
 * `published` moves when an entry is republished (UB 64704 was posted
 * 09/02/2026 and published 10/07); the page's posted date does not.
 */
export function postingPageFacts(html: string): PostingPageFacts {
  const fields = postingFields(html);
  const employmentType =
    EMPLOYMENT_TYPE_FIELDS.map((label) =>
      employmentTypeFromText(fields.get(label)),
    ).find((type) => type !== null) ?? null;
  const facts: PostingPageFacts = {
    employmentType,
    deadline: usDate(fields.get("Application Deadline Date")),
  };
  const posted = POSTED_DATE_FIELDS.map((label) =>
    usDate(fields.get(label)),
  ).find((date) => date !== null);
  if (posted) {
    facts.postedAt = posted;
  }
  const salary = fields.get("Salary Range");
  if (salary && SALARY_PATTERN.test(salary)) {
    // The label stays in the text: "salary" is what states an annual period.
    facts.pay = `Salary Range: ${salary}`;
  } else if (salary && NON_RATE_PAY.test(salary)) {
    // Posted pay that is not a rate ("$4,500 per 3 credit hour course") is
    // kept in the employer's words, with no amounts: it is shown as written
    // and never becomes structured pay.
    facts.pay = { original: `Salary Range: ${salary}` };
  }
  return facts;
}

/**
 * The posted date and stated salary a posting page shows ("Posted" on UB,
 * "Posting Date" on Buffalo State; "Salary Range"). Read by the accuracy
 * audit; the collector takes dates from the feed.
 */
export function postingPageStatedFacts(html: string): {
  postedAt: string | null;
  salary: string | null;
} {
  const fields = postingFields(html);
  return {
    postedAt: usDate(fields.get("Posted") ?? fields.get("Posting Date")),
    salary: fields.get("Salary Range") ?? null,
  };
}

/** Canonical posting URL on the portal host plus its numeric posting ID. */
function postingIdentity(
  href: string | null,
  origin: string,
): { url: string; externalId: string } | null {
  const canonical = canonicalUrl(href, origin);
  if (!canonical) {
    return null;
  }
  const parsed = new URL(canonical);
  const externalId = /^\/postings\/(\d+)\/?$/.exec(parsed.pathname)?.[1];
  return parsed.origin === origin && externalId
    ? { url: `${parsed.origin}/postings/${externalId}`, externalId }
    : null;
}

/**
 * PeopleAdmin applicant-portal Atom feed. Portals currently return every open
 * posting in one feed and ignore `page`; `rel="next"` is still followed when
 * present. Completeness is the entry count matching "View Results (N)".
 */
export async function collectPeopleAdminAtomJobsResult(
  config: PeopleAdminAtomCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = new URL(config.siteUrl).origin;
  const feedUrl = `${origin}/postings/search.atom`;
  const searchUrl = `${origin}/postings/search`;
  const source = buildSource(
    config,
    `peopleadmin:${new URL(origin).host}`,
    searchUrl,
    "PeopleAdmin Atom feed",
  );
  const maxPages = boundedInteger(config.maxPages, 5, 20);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const includeDetails = config.includeDetails ?? true;
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const detailFailures: CollectorFailure[] = [];
  const failures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let nextUrl: string | null = feedUrl;
  let feedExhausted = false;

  while (nextUrl && pagesFetched < maxPages && jobs.length < maxJobs) {
    const pageUrl: string = nextUrl;
    let feed: Element;
    try {
      const response = await fetchTextWithStatus(pageUrl, {
        ...options,
        ...hostPolicyForUrl(feedUrl),
        headers: { Accept: "application/atom+xml", ...options.headers },
      });
      httpStatus = response.status;
      pagesFetched += 1;
      feed = parseXmlDocument(response.text).documentElement;
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(pageUrl)));
      break;
    }

    for (const entry of xmlChildren(feed, "entry")) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const identity = postingIdentity(
        linkHref(entry, "alternate") ?? xmlChildText(entry, "id"),
        origin,
      );
      if (!identity || seenIds.has(identity.externalId)) {
        continue;
      }
      seenIds.add(identity.externalId);
      let pageFacts: PostingPageFacts = {};
      if (includeDetails) {
        try {
          const page = await fetchTextWithStatus(identity.url, {
            ...options,
            ...hostPolicyForUrl(identity.url),
            headers: { Accept: "text/html", ...options.headers },
          });
          pageFacts = postingPageFacts(page.text);
        } catch (error) {
          detailFailures.push({
            ...collectorFailure(
              error,
              "detail",
              identity.url,
              identity.externalId,
            ),
            kind: "detail",
          });
        }
      }
      jobs.push({
        source,
        externalId: identity.externalId,
        title: singleLine(xmlChildText(entry, "title")),
        employer: source.organization ?? null,
        url: identity.url,
        applicationUrl: identity.url,
        description: xmlChildText(entry, "content"),
        opportunityKind: config.opportunityKind ?? "job",
        sector: source.sector,
        sourceTier: source.sourceTier,
        postedAt: feedTimestamp(xmlChildText(entry, "published")),
        location: config.location ?? null,
        ...pageFacts,
      });
    }

    const next = canonicalUrl(linkHref(feed, "next"), origin);
    nextUrl = next && new URL(next).origin === origin ? next : null;
    feedExhausted = nextUrl === null;
  }

  let sourceTotal: number | null = null;
  if (failures.length === 0) {
    try {
      const response = await fetchTextWithStatus(searchUrl, {
        ...options,
        ...hostPolicyForUrl(searchUrl),
        headers: { Accept: "text/html", ...options.headers },
      });
      pagesFetched += 1;
      sourceTotal = sourceTotalFromHtml(response.text, SEARCH_TOTAL_PATTERN);
      if (sourceTotal === null) {
        failures.push({
          kind: "listing",
          code: "invalid_response",
          message: "PeopleAdmin search page did not state a result count",
          httpStatus: response.status,
          url: canonicalUrl(searchUrl),
          externalId: null,
        });
      }
    } catch (error) {
      failures.push(
        collectorFailure(error, "listing", canonicalUrl(searchUrl)),
      );
    }
  }

  const truncated =
    failures.length === 0 &&
    (!feedExhausted || (sourceTotal !== null && jobs.length < sourceTotal));
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `PeopleAdmin Atom feed returned ${jobs.length} of ${sourceTotal ?? "unknown"} postings`,
      httpStatus,
      url: canonicalUrl(feedUrl),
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
  result.evidence = { sourceTotal };
  return result;
}

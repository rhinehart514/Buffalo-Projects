/**
 * isolved Hire and ApplicantPro career boards (one platform, two domains:
 * `{tenant}.isolvedhire.com`, `{tenant}.applicantpro.com`).
 *
 * The board's list is a script-filled component, but each tenant serves a
 * plain `/sitemap.xml` naming one `/jobs/{id}.html` page per posting, and
 * each page carries a schema.org JobPosting. The sitemap can name postings
 * that have closed, so a posting is published only when its own page still
 * answers with a JobPosting; a 404 or 410 page is a taken-down posting.
 */
import { z } from "zod";

import type { RawCompensation, RawJobPosting } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import {
  boundedInteger,
  buildSource,
  calendarDate,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
} from "./http";
import { extractJsonLdJobPostingsWithEvidence } from "./jsonld";
import type { CollectorResult } from "./types";
import { parseXmlDocument, xmlChildren, xmlChildText } from "./xml";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchTextWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { parseJsonScriptPayloads } from "@/lib/http/jsonScriptPayloads";
import { isWnyLocationText } from "@/places/geography";

const isolvedHireConfig = {
  /** The tenant origin, e.g. `https://tcchealth.isolvedhire.com`. */
  boardUrl: z.string(),
  maxJobs: count.optional(),
  /**
   * Every posting is in WNY (a local employer's own board); otherwise a
   * posting must state a WNY place to be kept.
   */
  localInventory: z.boolean().optional(),
};

export type IsolvedHireCollectorConfig = CollectorConfig<
  typeof isolvedHireConfig
>;

export const isolvedHireCollector = defineCollector({
  name: "isolved-hire-sitemap",
  config: isolvedHireConfig,
  collect: collectIsolvedHireJobsResult,
});

const TENANT_ORIGIN =
  /^https:\/\/[a-z0-9-]+\.(?:isolvedhire|applicantpro)\.com$/u;
const JOB_PATH = /^\/jobs\/(\d+)\.html$/u;

const locationSchema = z.object({
  raw: z.string().nullish(),
  display: z.string().nullish(),
  city: z.string().nullish(),
  region: z.string().nullish(),
});

/**
 * isolved writes amounts as strings, some with separators ("40.00",
 * "80,000"); a blank or zero is not pay.
 */
const amount = z
  .union([
    z.string().transform((value) => Number(value.replaceAll(",", ""))),
    z.number(),
  ])
  .pipe(z.number().positive().finite())
  .nullish()
  .catch(null);
const salarySchema = z.object({
  "@type": z.literal("JobPosting"),
  baseSalary: z.object({
    currency: z.string().nullish(),
    value: z.object({
      unitText: z.string().nullish(),
      minValue: amount,
      maxValue: amount,
      value: amount,
    }),
  }),
});

const PERIODS: [RegExp, RawCompensation["period"]][] = [
  [/hour/iu, "hour"],
  [/day/iu, "day"],
  [/week/iu, "week"],
  [/month/iu, "month"],
  [/year|annual/iu, "year"],
];

const dollars = (rate: number) =>
  `$${rate.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(rate) ? 0 : 2,
  })}`;

/**
 * The pay a posting's JobPosting states in baseSalary, as the page wrote it;
 * null when it states none. A unit that cannot be a rate for the amount
 * ("40.00 per YEAR") is caught by pay plausibility downstream. Without a unit
 * we know ("" or "OTHER"), the amounts also stay as wording: "$927" for a
 * course is still the employer's pay.
 */
export function isolvedStatedPay(html: string): RawCompensation | null {
  for (const payload of parseJsonScriptPayloads(html)) {
    const parsed = salarySchema.safeParse(payload);
    if (!parsed.success) {
      continue;
    }
    const { currency, value } = parsed.data.baseSalary;
    const min = value.minValue ?? null;
    const max = value.maxValue ?? null;
    const single = value.value ?? null;
    if (min === null && max === null && single === null) {
      return null;
    }
    const unit = value.unitText ?? "";
    const period = PERIODS.find(([pattern]) => pattern.test(unit))?.[1];
    const stated = new Set(
      [min ?? single, max].filter((rate) => rate !== null).map(dollars),
    );
    return {
      original: period ? null : [...stated].join(" - "),
      min,
      max,
      amount: single,
      currency: currency ?? null,
      period: period ?? "unknown",
      provenance: "disclosed",
    };
  }
  return null;
}

/** "2026-10-21 00:00:00" and "2026-11-20 00:00:00T23:59" are dates. */
function placeText(location: RawJobPosting["location"]): string | null {
  const text = z.string().safeParse(location);
  if (text.success) {
    return text.data;
  }
  const parsed = locationSchema.safeParse(location);
  if (!parsed.success) {
    return null;
  }
  const { raw, display, city, region } = parsed.data;
  return [city, region].filter(Boolean).join(", ") || display || raw || null;
}

/** The posting pages a tenant sitemap names, in sitemap order, deduped. */
export function isolvedSitemapJobUrls(
  xml: string,
  origin: string,
): { url: string; id: string }[] {
  const document = parseXmlDocument(xml);
  const root = document.documentElement;
  if (root.localName !== "urlset") {
    throw new CollectorError(
      "isolved sitemap is not a urlset",
      "invalid_response",
    );
  }
  const seen = new Set<string>();
  const jobs: { url: string; id: string }[] = [];
  for (const entry of xmlChildren(root, "url")) {
    const url = canonicalUrl(xmlChildText(entry, "loc"));
    if (!url) {
      continue;
    }
    const parsed = new URL(url);
    const id = JOB_PATH.exec(parsed.pathname)?.[1];
    if (parsed.origin !== origin || !id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    jobs.push({ url: `${origin}/jobs/${id}.html`, id });
  }
  return jobs;
}

export async function collectIsolvedHireJobsResult(
  config: IsolvedHireCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const origin = config.boardUrl.replace(/\/+$/u, "").replace(/\/jobs$/u, "");
  if (!TENANT_ORIGIN.test(origin)) {
    throw new Error(`Invalid isolved Hire tenant: ${config.boardUrl}`);
  }
  const sitemapUrl = `${origin}/sitemap.xml`;
  const source = buildSource(
    config,
    `isolved:${new URL(origin).hostname}`,
    `${origin}/jobs/`,
    "isolved Hire",
  );
  const request = {
    ...options,
    ...hostPolicyForUrl(origin),
  };
  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let noPostingCount = 0;
  let truncated = false;

  let listed: { url: string; id: string }[] = [];
  try {
    const response = await fetchTextWithStatus(sitemapUrl, {
      ...request,
      headers: { Accept: "application/xml, text/xml", ...options.headers },
    });
    pagesFetched += 1;
    httpStatus = response.status;
    listed = isolvedSitemapJobUrls(response.text, origin);
    sourceTotal = listed.length;
  } catch (error) {
    failures.push(collectorFailure(error, "listing", sitemapUrl));
  }

  const maxJobs = boundedInteger(config.maxJobs, 500, 2000);
  if (listed.length > maxJobs) {
    truncated = true;
    failures.push(
      collectorFailure(
        new CollectorError(
          `isolved sitemap lists ${listed.length} postings; read the first ${maxJobs}`,
          "truncated",
        ),
        "listing",
        sitemapUrl,
      ),
    );
  }

  for (const { url, id } of listed.slice(0, maxJobs)) {
    let posting: RawJobPosting | undefined;
    let pay: RawCompensation | null = null;
    try {
      const response = await fetchTextWithStatus(url, {
        ...request,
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
      pay = isolvedStatedPay(response.text);
    } catch (error) {
      const failure = collectorFailure(error, "detail", url, id);
      detailFailures.push(failure);
      continue;
    }
    // A closed posting's page stays up without its JobPosting.
    if (!posting) {
      noPostingCount += 1;
      continue;
    }
    const place = placeText(posting.location);
    if (!config.localInventory && !(place && isWnyLocationText(place))) {
      outOfScopeCount += 1;
      continue;
    }
    jobs.push({
      ...posting,
      source,
      externalId: id,
      employer: source.organization ?? posting.employer ?? null,
      url,
      applicationUrl: url,
      pay,
      postedAt: calendarDate(posting.postedAt),
      deadline: calendarDate(posting.deadline),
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
    sourceTotal,
    outOfScopeCount,
    notes: [
      `Sitemap postings whose page no longer carries a JobPosting: ${noPostingCount}.`,
      `Taken-down postings (404/410): ${detailFailures.filter(isGoneDetail).length}.`,
    ],
  };
  return result;
}

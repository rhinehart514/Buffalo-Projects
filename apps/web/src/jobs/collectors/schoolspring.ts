import { z } from "zod";

import type {
  RawCompensation,
  RawCompensationPeriod,
  RawJobPosting,
} from "../types";

import {
  type CollectorConfig,
  count,
  defineCollector,
  strings,
} from "./adapter";
import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  calendarDate,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
} from "./http";
import type { CollectorResult } from "./types";

import type { CollectorFailure } from "@/lib/http/collectionFailure";
import {
  CollectorError,
  fetchJsonWithStatus,
  hostPolicyForUrl,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { isWnyLocationText } from "@/places/geography";

/**
 * SchoolSpring (PowerSchool) job boards. Each district or regional board is
 * a `<name>.schoolspring.com` domain; its public React front end reads the
 * same JSON this adapter reads from api.schoolspring.com: a paged listing
 * per board, then one detail per posting. A posting shared by several
 * boards (a district's own and the WNYRIC regional one) is read once.
 */
const schoolSpringConfig = {
  /** Board domains, e.g. "wnyric.schoolspring.com". */
  domains: strings,
  pageSize: count.optional(),
  maxPages: count.optional(),
  maxJobs: count.optional(),
};

export type SchoolSpringCollectorConfig = CollectorConfig<
  typeof schoolSpringConfig
>;

export const schoolSpringCollector = defineCollector({
  name: "schoolspring-board",
  config: schoolSpringConfig,
  collect: collectSchoolSpringJobsResult,
});

const API = "https://api.schoolspring.com/api/Jobs";
const DOMAIN = /^[a-z0-9-]+\.schoolspring\.com$/u;

const envelope = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ success: z.literal(true), value });

const listingSchema = envelope(
  z.object({
    jobsList: z.array(
      z.object({
        jobId: z.number().int().positive(),
        title: z.string(),
        employer: z.string().nullish(),
        location: z.string().nullish(),
      }),
    ),
  }),
);
const countSchema = envelope(z.number().int().nonnegative());

const text = z.string().nullish();
const detailSchema = envelope(
  z.object({
    jobInfo: z.object({
      jobId: z.number().int().positive(),
      jobTitle: z.string().trim().min(1),
      jobDescription: text,
      jobTypeName: text,
      shiftType: text,
      employerName: text,
      displayEmployer: text,
      applicationDeadline: text,
      closeDate: text,
      postDate: text,
      payDisplay: z.number().nullish(),
      payMin: z.number().nullish(),
      payMax: z.number().nullish(),
      salaryCode: text,
    }),
    jobLocations: z
      .array(z.object({ displayLocation: text, locationName: text }))
      .nullish(),
  }),
);

type Detail = z.infer<typeof detailSchema>["value"];

/** SchoolSpring's salaryCode ("Per Hour", "Per Year") as a pay period. */
function payPeriod(code: string): RawCompensationPeriod | null {
  switch (code.toLowerCase()) {
    case "per hour":
      return "hourly";
    case "per day":
      return "daily";
    case "per week":
      return "weekly";
    case "per month":
      return "monthly";
    case "per year":
    case "annual":
    case "annually":
      return "annual";
    default:
      return null;
  }
}

/** Pay only when the district chose to show it and stated an amount. */
export function schoolSpringPay(
  info: Detail["jobInfo"],
): RawCompensation | null {
  if (info.payDisplay !== 1 || !info.payMin || info.payMin <= 0) {
    return null;
  }
  const max = info.payMax && info.payMax >= info.payMin ? info.payMax : null;
  const code = info.salaryCode?.trim() ?? "";
  const amount =
    max && max !== info.payMin ? `$${info.payMin}-$${max}` : `$${info.payMin}`;
  return {
    original: [amount, code].filter(Boolean).join(" "),
    min: info.payMin,
    max: max ?? info.payMin,
    period: payPeriod(code),
    currency: "USD",
  };
}

/** "2026-11-28T04:59:00" → "2026-11-28"; anything else is not a date. */
function placesOf(detail: Detail, listed: string | null): string[] {
  const places = (detail.jobLocations ?? [])
    .map((place) => place.displayLocation?.trim())
    .filter((place): place is string => Boolean(place));
  return places.length > 0 ? places : listed ? [listed] : [];
}

export async function collectSchoolSpringJobsResult(
  config: SchoolSpringCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const domains = config.domains.map((domain) => domain.toLowerCase());
  if (domains.length === 0 || domains.some((domain) => !DOMAIN.test(domain))) {
    throw new Error("SchoolSpring config needs *.schoolspring.com domains");
  }
  const primary = domains[0] ?? "";
  const source = buildSource(
    config,
    `schoolspring:${primary}`,
    `https://${primary}/`,
    "SchoolSpring",
  );
  const pageSize = boundedInteger(config.pageSize, 100, 100);
  const maxPages = boundedInteger(config.maxPages, 10, 50);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 2000);
  const get = (url: string) =>
    fetchJsonWithStatus<unknown>(url, {
      ...options,
      ...hostPolicyForUrl(url),
      headers: { ...options.headers, Accept: "application/json" },
    });

  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const listed = new Map<number, { domain: string; location: string | null }>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal = 0;
  let truncated = false;

  for (const domain of domains) {
    const query = `domainName=${encodeURIComponent(domain)}`;
    const countUrl = `${API}/GetJobsCountWithSearch?${query}&keyword=&location=&category=&gradelevel=&jobtype=&organization=&swLat=&swLon=&neLat=&neLon=`;
    try {
      const counted = countSchema.safeParse((await get(countUrl)).data);
      if (!counted.success) {
        throw new CollectorError(
          "SchoolSpring count was not a number",
          "invalid_response",
        );
      }
      let read = 0;
      for (let page = 1; page <= maxPages; page += 1) {
        const url = `${API}/GetPagedJobsWithSearch?${query}&page=${page}&size=${pageSize}`;
        const response = await get(url);
        pagesFetched += 1;
        httpStatus = response.status;
        const parsed = listingSchema.safeParse(response.data);
        if (!parsed.success) {
          throw new CollectorError(
            "SchoolSpring listing omitted its job list",
            "invalid_response",
          );
        }
        const rows = parsed.data.value.jobsList;
        read += rows.length;
        for (const row of rows) {
          if (!listed.has(row.jobId)) {
            listed.set(row.jobId, { domain, location: row.location ?? null });
          }
        }
        if (rows.length < pageSize) {
          break;
        }
      }
      sourceTotal += counted.data.value;
      if (read < counted.data.value) {
        throw new CollectorError(
          `SchoolSpring ${domain} listed ${read} of ${counted.data.value} jobs`,
          "truncated",
        );
      }
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(countUrl)));
    }
  }

  const jobs: RawJobPosting[] = [];
  let outOfScopeCount = 0;
  for (const [jobId, { domain, location }] of listed) {
    if (jobs.length >= maxJobs) {
      truncated = true;
      break;
    }
    // A listing that plainly names a place outside WNY costs no detail.
    if (location && !isWnyLocationText(location)) {
      outOfScopeCount += 1;
      continue;
    }
    const detailUrl = `${API}/${jobId}?domainName=${encodeURIComponent(domain)}`;
    let detail: Detail;
    try {
      const parsed = detailSchema.safeParse((await get(detailUrl)).data);
      if (!parsed.success || parsed.data.value.jobInfo.jobId !== jobId) {
        throw new CollectorError(
          "SchoolSpring detail missing or for another job",
          "invalid_response",
        );
      }
      detail = parsed.data.value;
    } catch (error) {
      // Without its detail a posting has no stated place or text, so it is
      // left out; a 404/410 counts as taken down, anything else as partial.
      const failure = collectorFailure(
        error,
        "detail",
        detailUrl,
        String(jobId),
      );
      detailFailures.push({ ...failure, kind: "detail" });
      continue;
    }
    const places = placesOf(detail, location);
    if (!places.some(isWnyLocationText)) {
      outOfScopeCount += 1;
      continue;
    }
    const info = detail.jobInfo;
    const employmentType = employmentTypeFromText(
      info.jobTypeName ?? info.shiftType,
    );
    const url = `https://${domain}/jobdetail?jobId=${jobId}`;
    jobs.push({
      source,
      externalId: String(jobId),
      title: info.jobTitle,
      employer:
        info.employerName?.trim() || info.displayEmployer?.trim() || null,
      url,
      applicationUrl: url,
      description: info.jobDescription ?? null,
      location: places.join("; "),
      pay: schoolSpringPay(info),
      employmentType,
      opportunityKind: opportunityKindFromEmployment(employmentType),
      postedAt: calendarDate(info.postDate),
      deadline: calendarDate(info.applicationDeadline ?? info.closeDate),
    });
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
        "One posting listed on several boards is read once, from the first board that lists it. Pay only when the district displays it.",
      ],
    },
  };
}

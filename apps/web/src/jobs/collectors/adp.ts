import { z } from "zod";

import type { RawJobPosting, RawLocation } from "../types";

import { type CollectorConfig, count, defineCollector } from "./adapter";
import { opportunityKindFromEmployment } from "./employment";
import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  employmentTypeFromText,
  isGoneDetail,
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
 * ADP Workforce Now career centers. Each employer's public board
 * (recruitment.html?cid=...) is fed by an unauthenticated JSON endpoint,
 * `careercenter/public/events/staffing/v1/job-requisitions`, that the board
 * itself calls. Measured 2026-11-17: `$skip` is 1-based and a page holds at
 * most 20 requisitions whatever `$top` asks for; `meta.totalNumber` is the
 * board's full count. workforcenow.adp.com serves no robots.txt (it
 * redirects to a sign-in page), so the guard reads no rules for it.
 */
const adpWorkforceNowConfig = {
  /** The career center's client id, the `cid` in its public board URL. */
  cid: z.string(),
  /** The career center id; every board seen uses the default. */
  ccId: z.string().optional(),
  lang: z.string().optional(),
  maxPages: count.optional(),
  maxJobs: count.optional(),
  includeDetails: z.boolean().optional(),
};

export type AdpWorkforceNowCollectorConfig = CollectorConfig<
  typeof adpWorkforceNowConfig
>;

export const adpWorkforceNowCollector = defineCollector({
  name: "adp-workforce-now",
  config: adpWorkforceNowConfig,
  collect: collectAdpWorkforceNowJobsResult,
});

const ORIGIN = "https://workforcenow.adp.com";
const API = `${ORIGIN}/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions`;
const DEFAULT_CC_ID = "19000101_000001";
/** The most requisitions the endpoint returns per page. */
const PAGE_SIZE = 20;

const text = z.string().nullish();
const nameCode = z.object({ codeValue: text }).nullish();
const locationSchema = z.object({
  address: z
    .object({
      cityName: text,
      countrySubdivisionLevel1: z.object({ codeValue: text }).nullish(),
      postalCode: text,
    })
    .nullish(),
  nameCode: z.object({ shortName: text }).nullish(),
});
const requisitionSchema = z.object({
  itemID: z.string().trim().min(1),
  requisitionTitle: z.string().trim().min(1),
  clientRequisitionID: text,
  postDate: text,
  requisitionDescription: text,
  requisitionLocations: z.array(locationSchema).nullish(),
  workLevelCode: z.object({ shortName: text }).nullish(),
  customFieldGroup: z
    .object({
      stringFields: z
        .array(z.object({ nameCode, stringValue: text }))
        .nullish(),
    })
    .nullish(),
});
const pageSchema = z.object({
  jobRequisitions: z.array(z.unknown()),
  meta: z.object({ totalNumber: z.number().int().nonnegative() }),
});

type Requisition = z.infer<typeof requisitionSchema>;
type Location = z.infer<typeof locationSchema>;

function stringFieldValue(row: Requisition, code: string): string | null {
  const value = row.customFieldGroup?.stringFields?.find(
    (field) => field.nameCode?.codeValue === code,
  )?.stringValue;
  return value?.trim() || null;
}

/** "206 S. Elmwood Ave., Buffalo, NY, US" without the stray separators. */
function locationLabel(location: Location): string | null {
  const named = location.nameCode?.shortName?.trim().replace(/,\s*$/u, "");
  if (named) {
    return named;
  }
  const address = location.address;
  const label = [
    address?.cityName,
    address?.countrySubdivisionLevel1?.codeValue,
    address?.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  return label || null;
}

function rawLocation(location: Location, label: string | null): RawLocation {
  const address = location.address;
  return {
    raw: label,
    city: address?.cityName ?? null,
    region: address?.countrySubdivisionLevel1?.codeValue ?? null,
    postalCode: address?.postalCode ?? null,
    country: "US",
  };
}

function defaultScope(location: string | null): boolean {
  return location === null || isWnyLocationText(location);
}

export async function collectAdpWorkforceNowJobsResult(
  config: AdpWorkforceNowCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  if (!/^[0-9a-f-]{36}$/iu.test(config.cid)) {
    throw new Error("Invalid ADP Workforce Now cid");
  }
  const ccId = config.ccId ?? DEFAULT_CC_ID;
  const lang = config.lang ?? "en_US";
  const query = { cid: config.cid, ccId, lang };
  const boardUrl = `${ORIGIN}/mascsr/default/mdf/recruitment/recruitment.html?${new URLSearchParams(query)}`;
  const source = buildSource(
    config,
    `adp-workforce-now:${config.cid}`,
    boardUrl,
    "ADP Workforce Now",
  );
  const maxPages = boundedInteger(config.maxPages, 25, 50);
  const maxJobs = boundedInteger(config.maxJobs, 500, 1000);
  const includeDetails = config.includeDetails ?? true;
  // A requisition that states no location stays in, and the refresh decides it
  // by source policy.
  const inScope = config.listingInScope ?? defaultScope;
  const get = (url: string) =>
    fetchJsonWithStatus<unknown>(url, {
      ...options,
      ...hostPolicyForUrl(url),
      headers: { ...options.headers, Accept: "application/json" },
    });

  const jobs: RawJobPosting[] = [];
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  const seen = new Set<string>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let outOfScopeCount = 0;
  let listed = 0;
  let exhausted = false;

  for (let page = 0; page < maxPages && jobs.length < maxJobs; page += 1) {
    const url = `${API}?${new URLSearchParams({
      ...query,
      $top: String(PAGE_SIZE),
      $skip: String(page * PAGE_SIZE + 1),
    })}`;
    let rows: unknown[];
    try {
      const response = await get(url);
      httpStatus = response.status;
      pagesFetched += 1;
      const parsed = pageSchema.safeParse(response.data);
      if (!parsed.success) {
        throw new CollectorError(
          "ADP Workforce Now page omitted its requisitions or total",
          "invalid_response",
        );
      }
      sourceTotal ??= parsed.data.meta.totalNumber;
      rows = parsed.data.jobRequisitions;
    } catch (error) {
      failures.push(collectorFailure(error, "listing", canonicalUrl(url)));
      break;
    }
    if (rows.length === 0) {
      exhausted = true;
      break;
    }
    for (const input of rows) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const parsed = requisitionSchema.safeParse(input);
      if (!parsed.success) {
        failures.push(
          collectorFailure(
            new CollectorError(
              "Invalid ADP Workforce Now requisition",
              "invalid_response",
            ),
            "listing",
            canonicalUrl(url),
          ),
        );
        continue;
      }
      const row = parsed.data;
      if (seen.has(row.itemID)) {
        continue;
      }
      seen.add(row.itemID);
      listed += 1;
      const located = (row.requisitionLocations ?? []).flatMap((location) => {
        const label = locationLabel(location);
        return label && label !== "US" ? [{ location, label }] : [];
      });
      const place =
        located.find(({ label }) => isWnyLocationText(label)) ?? located[0];
      const scopeText =
        located.length > 0
          ? located.map(({ label }) => label).join("; ")
          : null;
      if (!inScope(scopeText)) {
        outOfScopeCount += 1;
        continue;
      }

      let detail: Requisition | null = null;
      if (includeDetails) {
        const detailUrl = `${API}/${encodeURIComponent(row.itemID)}?${new URLSearchParams(query)}`;
        try {
          const response = await get(detailUrl);
          const parsedDetail = requisitionSchema.safeParse(response.data);
          if (
            !parsedDetail.success ||
            parsedDetail.data.itemID !== row.itemID
          ) {
            throw new CollectorError(
              "ADP Workforce Now detail missing or for another requisition",
              "invalid_response",
            );
          }
          detail = parsedDetail.data;
        } catch (error) {
          const failure = collectorFailure(
            error,
            "detail",
            canonicalUrl(detailUrl),
            row.itemID,
          );
          detailFailures.push({ ...failure, kind: "detail" });
          if (isGoneDetail(failure)) {
            continue;
          }
        }
      }

      const record = detail ?? row;
      const externalJobId = stringFieldValue(record, "ExternalJobID");
      const postingUrl = canonicalUrl(
        `${ORIGIN}/mascsr/default/mdf/recruitment/recruitment.html?${new URLSearchParams(
          { ...query, jobId: externalJobId ?? row.itemID },
        )}`,
      );
      const employmentType = employmentTypeFromText(
        record.workLevelCode?.shortName,
      );
      jobs.push({
        source,
        externalId: row.itemID,
        title: record.requisitionTitle,
        employer: source.organization,
        url: postingUrl,
        applicationUrl: postingUrl,
        location: place ? rawLocation(place.location, place.label) : null,
        // The board's own salary line ("25 to 30 (USD) Hourly"), only when
        // the employer filled it in.
        pay: stringFieldValue(record, "SalaryRange"),
        description: detail?.requisitionDescription ?? null,
        employmentType,
        opportunityKind:
          config.opportunityKind ??
          opportunityKindFromEmployment(employmentType),
        postedAt: record.postDate ?? null,
      });
    }
    if (
      rows.length < PAGE_SIZE ||
      (sourceTotal !== null && (page + 1) * PAGE_SIZE >= sourceTotal)
    ) {
      exhausted = true;
      break;
    }
  }

  const truncated = failures.length === 0 && !exhausted;
  if (truncated) {
    failures.push(
      collectorFailure(
        new CollectorError(
          `ADP Workforce Now read ${listed} of ${sourceTotal ?? "unknown"} requisitions (page or job bound)`,
          "truncated",
        ),
        "listing",
        canonicalUrl(API),
      ),
    );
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
        "Pay is the board's own SalaryRange line, present only when the employer stated it. Requisitions with no stated location are kept for source policy to decide.",
      ],
    },
  };
}

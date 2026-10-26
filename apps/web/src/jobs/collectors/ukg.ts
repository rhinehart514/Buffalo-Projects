import { z } from "zod";

import type { RawJobPosting, RawLocation } from "../types";

import {
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  CollectorError,
  fetchJsonWithStatus,
  fetchTextWithStatus,
  hostPolicyForUrl,
  stringValue,
} from "./http";
import {
  type CollectorFailure,
  type CollectorFetchOptions,
  type CollectorResult,
  type UkgRecruitingCollectorConfig,
} from "./types";

const addressSchema = z.object({
  City: z.string().nullish(),
  PostalCode: z.string().nullish(),
  State: z.object({ Code: z.string().nullish() }).nullish(),
  Country: z.object({ Code: z.string().nullish() }).nullish(),
});
const opportunitySchema = z.object({
  Id: z.string().min(1),
  Title: z.string().nullish(),
  RequisitionNumber: z.string().nullish(),
  FullTime: z.boolean().nullish(),
  PostedDate: z.string().nullish(),
  BriefDescription: z.string().nullish(),
  Locations: z.array(z.object({ Address: addressSchema.nullish() })).nullish(),
});
type UkgOpportunity = z.infer<typeof opportunitySchema>;
const searchSchema = z.object({
  opportunities: z.array(z.unknown()),
  totalCount: z.number().int().nonnegative(),
});
/**
 * The detail page's PostedDate is when the opportunity was first posted; the
 * search row's moves with edits (ECMC's posted 10/01 listed as 10/12, its
 * UpdatedDate).
 */
const detailSchema = z.object({
  Description: z.string().nullish(),
  PostedDate: z.string().nullish(),
});
type UkgDetail = z.infer<typeof detailSchema>;

/** Detail pages embed the posting as `CandidateOpportunityDetail({...})`. */
const DETAIL_MARKER = "CandidateOpportunityDetail(";

function boardRoot(config: UkgRecruitingCollectorConfig): string {
  return config.boardUrl.replace(/\/+$/, "");
}

function detailUrl(config: UkgRecruitingCollectorConfig, id: string): string {
  return `${boardRoot(config)}/OpportunityDetail?opportunityId=${encodeURIComponent(id)}`;
}

/** The balanced JSON object that starts at `start`, honoring strings. */
function jsonObjectAt(text: string, start: number): string | null {
  if (text[start] !== "{") {
    return null;
  }
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (char === "\\") {
        index += 1;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }
  return null;
}

/** The posting object embedded in a UKG opportunity detail page. */
function ukgDetailFromHtml(html: string): UkgDetail | null {
  const marker = html.indexOf(DETAIL_MARKER);
  const json =
    marker < 0 ? null : jsonObjectAt(html, marker + DETAIL_MARKER.length);
  if (!json) {
    return null;
  }
  try {
    const parsed = detailSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function ukgLocation(opportunity: UkgOpportunity): string | RawLocation | null {
  const addresses = (opportunity.Locations ?? [])
    .map((location) => location.Address)
    .filter((address) => stringValue(address?.City) !== null);
  const [first] = addresses;
  if (!first) {
    return null;
  }
  if (addresses.length === 1) {
    return {
      city: stringValue(first.City),
      region: stringValue(first.State?.Code),
      postalCode: stringValue(first.PostalCode),
      country: stringValue(first.Country?.Code),
    };
  }
  // Several work sites: keep every place so scope checks can see each one.
  return addresses
    .map((address) =>
      [address?.City, address?.State?.Code]
        .map(stringValue)
        .filter(Boolean)
        .join(", "),
    )
    .join("; ");
}

function ukgRawPosting(
  config: UkgRecruitingCollectorConfig,
  source: ReturnType<typeof buildSource>,
  opportunity: UkgOpportunity,
  detail: UkgDetail | null,
): RawJobPosting {
  const url = canonicalUrl(detailUrl(config, opportunity.Id));
  return {
    source,
    externalId: opportunity.Id,
    title: stringValue(opportunity.Title),
    employer: source.organization ?? null,
    url,
    applicationUrl: url,
    description:
      stringValue(detail?.Description) ??
      stringValue(opportunity.BriefDescription),
    location: ukgLocation(opportunity),
    opportunityKind: config.opportunityKind ?? "job",
    sector: source.sector,
    sourceTier: source.sourceTier,
    // UKG boards label every posting either Full Time or Part Time.
    employmentType:
      opportunity.FullTime === true
        ? "full_time"
        : opportunity.FullTime === false
          ? "part_time"
          : null,
    postedAt:
      stringValue(detail?.PostedDate) ?? stringValue(opportunity.PostedDate),
  };
}

const embeddedPostingSchema = opportunitySchema.extend({
  Description: z.string().nullish(),
  OpportunityIsClosed: z.boolean().nullish(),
});

function embeddedPosting(
  html: string,
): z.infer<typeof embeddedPostingSchema> | null {
  const marker = html.indexOf(DETAIL_MARKER);
  const json =
    marker < 0 ? null : jsonObjectAt(html, marker + DETAIL_MARKER.length);
  if (!json) {
    return null;
  }
  try {
    const parsed = embeddedPostingSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * The posting a UKG opportunity page embeds, mapped as the collector maps
 * it, and whether the board marks it closed. Null when the page carries none.
 */
export function ukgPostingFromHtml(
  html: string,
  pageUrl: string,
): { posting: RawJobPosting; closed: boolean } | null {
  const boardUrl = /^(.*)\/OpportunityDetail\b/u.exec(pageUrl)?.[1];
  const opportunity = embeddedPosting(html);
  if (!boardUrl || !opportunity) {
    return null;
  }
  const config: UkgRecruitingCollectorConfig = { boardUrl };
  const source = buildSource(
    config,
    `ukg:${new URL(boardUrl).host}${new URL(boardUrl).pathname}`,
    boardUrl,
    "UKG Pro Recruiting",
  );
  return {
    posting: ukgRawPosting(config, source, opportunity, {
      Description: opportunity.Description,
      PostedDate: opportunity.PostedDate,
    }),
    closed: opportunity.OpportunityIsClosed === true,
  };
}

async function fetchDetail(
  config: UkgRecruitingCollectorConfig,
  id: string,
  options: CollectorFetchOptions,
): Promise<UkgDetail> {
  const url = detailUrl(config, id);
  const response = await fetchTextWithStatus(url, {
    ...options,
    ...hostPolicyForUrl(url),
    headers: { Accept: "text/html", ...options.headers },
  });
  const detail = ukgDetailFromHtml(response.text);
  if (!detail) {
    throw new CollectorError(
      "UKG opportunity page carried no posting data",
      "invalid_response",
      response.status,
    );
  }
  return detail;
}

/**
 * UKG Pro Recruiting (formerly UltiPro) public job board. Pages the board's
 * `LoadSearchResults` JSON with Top/Skip and proves completeness against its
 * `totalCount`; each opportunity page supplies the full description and the
 * original posting date. Pay and
 * deadlines are left to the description text.
 *
 * Unusable where robots.txt forbids the search: UKG's recruiting hosts
 * (recruiting.ultipro.com, *.rec.pro.ukg.net) all serve `Disallow: /`,
 * `Allow: *\/JobBoard/`, `Disallow: *\/JobBoardView` as of 2026-10-26, and
 * the board page loads its listings only from `JobBoardView/LoadSearchResults`
 * (no sitemap or feed under `JobBoard/` answers). The robots guard in
 * http.ts refuses that request, so on those hosts this collector fails with
 * `robots_disallowed` before reading anything; ECMC and People Inc. are
 * paused in pausedSources.ts for that reason. Opportunity pages stay
 * allowed, so `ukgPostingFromHtml` still serves single-posting reads.
 */
export async function collectUkgRecruitingJobsResult(
  config: UkgRecruitingCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const searchUrl = `${boardRoot(config)}/JobBoardView/LoadSearchResults`;
  const source = buildSource(
    config,
    `ukg:${new URL(searchUrl).host}${new URL(boardRoot(config)).pathname}`,
    boardRoot(config),
    "UKG Pro Recruiting",
  );
  const pageSize = boundedInteger(config.pageSize, 50, 50);
  const maxJobs = boundedInteger(config.maxJobs, 1000, 1000);
  const includeDetails = config.includeDetails ?? true;
  const jobs: RawJobPosting[] = [];
  const seenIds = new Set<string>();
  const failures: CollectorFailure[] = [];
  const detailFailures: CollectorFailure[] = [];
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;

  for (let skip = 0; jobs.length < maxJobs; skip += pageSize) {
    let rows: unknown[];
    try {
      const response = await fetchJsonWithStatus<unknown>(searchUrl, {
        ...options,
        ...hostPolicyForUrl(searchUrl),
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...options.headers,
        },
        body: JSON.stringify({
          opportunitySearch: {
            Top: pageSize,
            Skip: skip,
            QueryString: "",
            OrderBy: [
              {
                Value: "postedDateDesc",
                PropertyName: "PostedDate",
                Ascending: false,
              },
            ],
            Filters: [],
          },
        }),
      });
      httpStatus = response.status;
      pagesFetched += 1;
      const parsed = searchSchema.safeParse(response.data);
      if (!parsed.success) {
        throw new CollectorError(
          "UKG search response omitted opportunities or totalCount",
          "invalid_response",
          response.status,
        );
      }
      sourceTotal ??= parsed.data.totalCount;
      rows = parsed.data.opportunities;
    } catch (error) {
      failures.push(
        collectorFailure(error, "listing", canonicalUrl(searchUrl)),
      );
      break;
    }

    // Rows that fail the schema are skipped and surface as a count shortfall.
    for (const row of rows) {
      const opportunity = opportunitySchema.safeParse(row);
      if (
        !opportunity.success ||
        seenIds.has(opportunity.data.Id) ||
        jobs.length >= maxJobs
      ) {
        continue;
      }
      seenIds.add(opportunity.data.Id);
      let detail: UkgDetail | null = null;
      if (includeDetails) {
        try {
          detail = await fetchDetail(config, opportunity.data.Id, options);
        } catch (error) {
          detailFailures.push({
            ...collectorFailure(
              error,
              "detail",
              canonicalUrl(detailUrl(config, opportunity.data.Id)),
              opportunity.data.Id,
            ),
            kind: "detail",
          });
        }
      }
      jobs.push(ukgRawPosting(config, source, opportunity.data, detail));
    }

    if (rows.length < pageSize || skip + pageSize >= (sourceTotal ?? 0)) {
      break;
    }
  }

  const truncated =
    failures.length === 0 && sourceTotal !== null && jobs.length < sourceTotal;
  if (truncated) {
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `UKG board listing stopped at ${jobs.length} of ${sourceTotal} opportunities`,
      httpStatus,
      url: canonicalUrl(searchUrl),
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

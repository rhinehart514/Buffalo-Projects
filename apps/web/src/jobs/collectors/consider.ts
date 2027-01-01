import { z } from "zod";

import {
  FORTY_THREE_NORTH_ACCESS,
  FORTY_THREE_NORTH_SOURCE,
} from "../sourceRegistry";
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
import {
  arrayValue,
  boundedInteger,
  buildSource,
  canonicalUrl,
  collectorFailure,
  collectorResult,
  isGoneDetail,
  employmentTypeFromText,
  locationInput,
  recordValue,
  safeImageReference,
  stringField,
  stringValue,
  workModeFromText,
} from "./http";
import { linkedPosting } from "./linkedDescription";
import {
  type CollectorDetailFailure,
  type CollectorEvidence,
  type CollectorResult,
} from "./types";

import { type CollectorFailure } from "@/lib/http/collectionFailure";
import {
  fetchJsonWithStatus,
  fetchTextWithStatus,
  CollectorError,
  isGoneHttpError,
} from "@/lib/http/collectionTransport";
import {
  DEFAULT_MAX_RESPONSE_BYTES,
  type CollectorFetchOptions,
} from "@/lib/http/collectionTypes";
import { normalizeSafeUrl } from "@/lib/http/collectionUrl";
import { mapLimited } from "@/services/jev";
import { DAY_MS } from "@/time/duration";

const LINKED_POSTING_TIMEOUT_MS = 15_000;
const LINKED_POSTING_CONCURRENCY = 4;

const considerConfig = {
  /** Defaults to 50; Consider currently caps this endpoint at 50. */
  pageSize: count.optional(),
  /** Defaults to six pages; the adapter never permits more than eight. */
  maxPages: count.optional(),
  maxJobs: count.optional(),
  /** Optional bounded canonical-page checks for freshness evidence. */
  verifyCanonicalDetails: z.boolean().optional(),
  maxCanonicalDetails: count.optional(),
  /** Exact public hosts permitted for canonical application/detail URLs. */
  allowedApplyHosts: strings.optional(),
};

type ConsiderCollectorConfig = CollectorConfig<typeof considerConfig> & {
  /** The time listing ages are measured from; defaults to now. */
  now?: Date;
};

export const considerCollector = defineCollector({
  name: "consider",
  config: considerConfig,
  collect: collectConsiderBoard,
  syndicated: true,
});

const CONSIDER_JOBS_ENDPOINT = FORTY_THREE_NORTH_ACCESS.endpoint;
const CONSIDER_SOURCE_URL = FORTY_THREE_NORTH_SOURCE.sourceUrl;
const CONSIDER_BOARD_ID = FORTY_THREE_NORTH_ACCESS.boardId;
const CONSIDER_PARENT_SLUG = FORTY_THREE_NORTH_ACCESS.parentSlug;
const CONSIDER_DEFAULT_PAGE_SIZE = 50;
const CONSIDER_DEFAULT_MAX_PAGES = 6;
const CONSIDER_MAX_PAGES = 8;

/**
 * Hosts observed in the 43North feed on 2026-08-10. This is intentionally an
 * exact allowlist: an application URL supplied by a portfolio job cannot
 * widen the collector's fetch surface at runtime.
 */
const CONSIDER_ALLOWED_APPLY_HOSTS = FORTY_THREE_NORTH_ACCESS.allowedApplyHosts;

/**
 * The board keeps portfolio listings open for years (a 2022 Hypercare
 * internship and 2024 ARCA and Peeva roles on 2026-10-16). Older than this,
 * a listing is not published.
 */
const STALE_TIMESTAMP_MS = 90 * DAY_MS;
/** A listing this old whose canonical detail check failed is not published. */
const UNVERIFIED_STALE_MS = 30 * DAY_MS;

interface ConsiderPage {
  total: number;
  jobs: Record<string, unknown>[];
  meta: {
    size: number;
    sequence?: string;
  };
}

interface CanonicalDetailEvidence {
  verified: boolean;
  status: number;
  /** Pay the employer's own page states in its fields; null when none. */
  pay: RawCompensation | null;
}

interface ConsiderSession {
  csrfToken: string;
  cookie: string;
}

function serverInitialData(text: string): Record<string, unknown> {
  const marker = "window.serverInitialData = ";
  const markerIndex = text.indexOf(marker);
  const scriptEnd = text.indexOf("</script>", markerIndex + marker.length);
  if (markerIndex < 0 || scriptEnd < 0) {
    throw new CollectorError(
      "Consider board page did not expose serverInitialData",
      "invalid_response",
    );
  }
  const assignment = text
    .slice(markerIndex + marker.length, scriptEnd)
    .trim()
    .replace(/;\s*$/, "");
  try {
    const parsed = recordValue(JSON.parse(assignment));
    if (!parsed) {
      throw new Error("value was not an object");
    }
    return parsed;
  } catch (error) {
    throw new CollectorError(
      "Consider board page exposed invalid serverInitialData",
      "invalid_response",
      null,
      error,
    );
  }
}

export function splitSetCookieHeader(value: string): string[] {
  return value.split(/,(?=\s*[^;,\s]+=)/g);
}

function considerSessionCookies(
  headers: CollectorResponseHeaders | undefined,
): string {
  const values =
    headers?.getSetCookie?.() ??
    (headers?.get("set-cookie")
      ? splitSetCookieHeader(headers.get("set-cookie") ?? "")
      : []);
  const cookies = values
    .map((value) => value.split(";", 1)[0]?.trim() ?? "")
    .filter((value) => /^(?:session|session\.sig)=/.test(value));
  if (!cookies.some((value) => value.startsWith("session="))) {
    throw new CollectorError(
      "Consider board page did not establish a collector session",
      "invalid_response",
    );
  }
  return cookies.join("; ");
}

type CollectorResponseHeaders = NonNullable<
  Awaited<ReturnType<typeof fetchTextWithStatus>>["headers"]
>;

async function establishConsiderSession(
  sourceUrl: string,
  options: CollectorFetchOptions,
): Promise<ConsiderSession> {
  const response = await fetchTextWithStatus(sourceUrl, {
    ...options,
    allowedHosts: FORTY_THREE_NORTH_ACCESS.allowedSourceHosts,
    allowedHostRelation: "exact",
    headers: {
      Accept: "text/html, application/xhtml+xml",
      ...options.headers,
    },
  });
  const csrfToken = stringField(serverInitialData(response.text), "csrfToken");
  if (!csrfToken) {
    throw new CollectorError(
      "Consider board page did not expose a CSRF token",
      "invalid_response",
      response.status,
    );
  }
  return {
    csrfToken,
    cookie: considerSessionCookies(response.headers),
  };
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function scalarString(value: unknown): string | null {
  if (typeof value === "string") {
    return stringValue(value);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function requiredInteger(value: unknown, field: string): number {
  const number = finiteNumber(value);
  if (number === null || !Number.isInteger(number) || number < 0) {
    throw new CollectorError(
      `Consider response field ${field} must be a non-negative integer`,
      "invalid_response",
    );
  }
  return number;
}

function considerPagePayload(payload: unknown, pageSize: number): ConsiderPage {
  const response = recordValue(payload);
  if (!response) {
    throw new CollectorError(
      "Consider response must be an object",
      "invalid_response",
    );
  }

  const total = requiredInteger(response["total"], "total");
  const rowsValue = response["jobs"];
  if (!Array.isArray(rowsValue)) {
    throw new CollectorError(
      "Consider response jobs must be an array",
      "invalid_response",
    );
  }
  const jobs = rowsValue
    .map(recordValue)
    .filter((job): job is Record<string, unknown> => job !== null);
  if (jobs.length !== rowsValue.length) {
    throw new CollectorError(
      "Consider response jobs must contain only objects",
      "invalid_response",
    );
  }

  const meta = recordValue(response["meta"]);
  if (!meta) {
    throw new CollectorError(
      "Consider response meta must be an object",
      "invalid_response",
    );
  }
  const responseSize = finiteNumber(meta["size"]);
  if (
    responseSize === null ||
    !Number.isInteger(responseSize) ||
    responseSize < 1 ||
    responseSize > pageSize
  ) {
    throw new CollectorError(
      `Consider response meta.size must be an integer between 1 and ${pageSize}`,
      "invalid_response",
    );
  }

  const sequenceValue = meta["sequence"];
  let sequence: string | undefined;
  if (sequenceValue !== undefined && sequenceValue !== null) {
    sequence = stringValue(sequenceValue) ?? undefined;
    if (!sequence) {
      throw new CollectorError(
        "Consider response meta.sequence must be a non-empty string when present",
        "invalid_response",
      );
    }
  }

  return {
    total,
    jobs,
    meta: sequence ? { size: responseSize, sequence } : { size: responseSize },
  };
}

function considerPeriod(value: unknown): RawCompensationPeriod | null {
  const period = stringValue(value)?.toLowerCase();
  switch (period) {
    case "hour":
    case "hourly":
    case "per_hour":
      return period === "hour" ? "hour" : period;
    case "day":
    case "daily":
    case "per_day":
      return period === "day" ? "day" : period;
    case "week":
    case "weekly":
    case "per_week":
      return period === "week" ? "week" : period;
    case "month":
    case "monthly":
    case "per_month":
      return period === "month" ? "month" : period;
    case "year":
    case "annual":
    case "annually":
    case "per_year":
      return period === "year" ? "year" : period;
    default:
      return null;
  }
}

function considerSalary(value: unknown): RawCompensation | null {
  const salary = recordValue(value);
  // isOriginal=true marks a range the employer posted; false marks one
  // Consider estimated. The 43North board never shows estimates; publishing
  // one as pay misstated Floe's band (2026-10-13), and none of 64 matched a
  // posting. A range without the flag cannot be attributed, so it is not pay.
  if (!salary || salary["isOriginal"] !== true) {
    return null;
  }

  const currency =
    scalarString(salary["currency"]) ??
    stringField(recordValue(salary["currency"]), "value", "label");
  const period =
    considerPeriod(salary["period"]) ??
    considerPeriod(
      stringField(recordValue(salary["period"]), "value", "label"),
    );
  const original = stringField(salary, "original", "display", "text");
  return {
    original,
    min: finiteNumber(salary["minValue"]),
    max: finiteNumber(salary["maxValue"]),
    period,
    currency,
    // The board flags this range as the employer's own (isOriginal=true).
    provenance: "disclosed",
  };
}

function considerLocation(value: unknown): string | null {
  const direct = scalarString(value);
  if (direct) {
    return direct;
  }
  const parsed = locationInput(value);
  if (typeof parsed === "string") {
    return parsed;
  }
  if (!parsed) {
    return null;
  }
  return (
    parsed.display ??
    parsed.raw ??
    ([parsed.address, parsed.city, parsed.region, parsed.postalCode]
      .filter((part): part is string => typeof part === "string")
      .join(", ") ||
      null)
  );
}

function considerLocations(row: Record<string, unknown>): string | null {
  const locations = arrayValue(row["locations"])
    .map(considerLocation)
    .filter((location): location is string => location !== null);
  return locations.length > 0 ? locations.join("; ") : null;
}

function considerJobId(row: Record<string, unknown>): string | null {
  return scalarString(row["jobId"]);
}

function allowedUrl(
  value: unknown,
  allowedHosts: readonly string[],
): string | null {
  // The 43North feed currently contains one source-owned Signos URL using
  // HTTP. Upgrade transport before applying the exact-host policy rather than
  // dropping an otherwise source-reported opening or exposing an insecure
  // application link.
  const rawValue = scalarString(value);
  const secureValue = rawValue?.replace(/^http:\/\//i, "https://") ?? null;
  const secureCanonical = canonicalUrl(secureValue);
  return secureCanonical
    ? normalizeSafeUrl(secureCanonical, {
        allowedHosts,
        allowedHostRelation: "exact",
      })
    : null;
}

function detailUrlForRow(
  row: Record<string, unknown>,
  allowedHosts: readonly string[],
  externalId: string,
): { url: string; applicationUrl: string } {
  const rawUrl = stringField(row, "url");
  const rawApplyUrl = stringField(row, "applyUrl");
  const url = rawUrl ? allowedUrl(rawUrl, allowedHosts) : null;
  const applicationUrl = allowedUrl(rawApplyUrl ?? rawUrl, allowedHosts);

  if (rawUrl && !url) {
    throw new CollectorError(
      `Consider job ${externalId} has a detail URL outside the approved host policy`,
      "unapproved_host",
    );
  }
  if (!applicationUrl) {
    throw new CollectorError(
      `Consider job ${externalId} has no safe canonical application URL`,
      "unapproved_host",
    );
  }

  return {
    url: url ?? applicationUrl,
    applicationUrl,
  };
}

function considerRawPosting(
  config: ConsiderCollectorConfig,
  source: ReturnType<typeof buildSource>,
  row: Record<string, unknown>,
  allowedHosts: readonly string[],
): RawJobPosting {
  const externalId = considerJobId(row);
  if (!externalId) {
    throw new CollectorError(
      "Consider job is missing a stable jobId",
      "invalid_response",
    );
  }

  const employer = stringField(row, "companyName");
  if (!employer) {
    throw new CollectorError(
      `Consider job ${externalId} is missing companyName portfolio attribution`,
      "invalid_response",
    );
  }
  const title = stringField(row, "title");
  if (!title) {
    throw new CollectorError(
      `Consider job ${externalId} is missing title`,
      "invalid_response",
    );
  }

  const urls = detailUrlForRow(row, allowedHosts, externalId);
  const location = considerLocations(row);
  const typeText = arrayValue(row["jobTypes"])
    .map(
      (type) =>
        stringField(recordValue(type), "label", "value") ?? scalarString(type),
    )
    .filter((type): type is string => type !== null)
    .join(", ");
  const logos = recordValue(row["companyLogos"]);
  const manualLogo = stringField(recordValue(logos?.["manual"]), "src");
  const workMode =
    row["hybrid"] === true
      ? "hybrid"
      : row["remote"] === true
        ? "remote"
        : workModeFromText(location);

  return {
    source,
    externalId,
    title,
    // The board is the source; companyName is the explicit portfolio employer.
    employer,
    url: urls.url,
    applicationUrl: urls.applicationUrl,
    image: safeImageReference(
      manualLogo,
      urls.url ?? source.sourceUrl ?? undefined,
      source.sourceUrl,
    ),
    description: null,
    location,
    pay: considerSalary(row["salary"]),
    opportunityKind: config.opportunityKind ?? "job",
    sector: source.sector,
    sourceTier: source.sourceTier,
    workMode,
    employmentType: employmentTypeFromText(typeText),
    // applicationWindow.status=accepting is not freshness evidence by itself,
    // but any other window status is evidence the posting closed.
    freshness:
      (stringField(recordValue(row["applicationWindow"]), "status") ??
        "accepting") === "accepting"
        ? "unknown"
        : "expired",
    postedAt: stringField(row, "timeStamp"),
    deadline: null,
  };
}

function normalizedSearchText(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp|nbsp|quot|#39|apos);/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const DAYFORCE_ATTRIBUTES = /"jobPostingAttributes":(\[[^\]]*\])/u;
const dayforceAttributesSchema = z.array(
  z.object({ name: z.string(), value: z.unknown() }),
);

/**
 * Pay from a Dayforce posting page (ACV). The page keeps it in fields its
 * script renders ("PayType": "Hourly", "HiringMinRate": 22.6), and the board
 * passes none of it on. A lone minimum stays a minimum.
 */
export function dayforceStatedPay(html: string): RawCompensation | null {
  const source = DAYFORCE_ATTRIBUTES.exec(html)?.[1];
  if (!source) {
    return null;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(source);
  } catch {
    return null;
  }
  const parsed = dayforceAttributesSchema.safeParse(payload);
  if (!parsed.success) {
    return null;
  }
  const fields = new Map(parsed.data.map(({ name, value }) => [name, value]));
  const rate = (name: string) => {
    const value = z.number().positive().safeParse(fields.get(name));
    return value.success ? value.data : null;
  };
  const payType = fields.get("PayType");
  const period =
    payType === "Hourly" ? "hour" : payType === "Salary" ? "year" : null;
  const amount = rate("HiringRate");
  const min = rate("HiringMinRate");
  const max = rate("HiringMaxRate");
  if (!period || (amount === null && min === null && max === null)) {
    return null;
  }
  return { amount, min, max, currency: "USD", period, provenance: "disclosed" };
}

async function verifyCanonicalDetail(
  url: string,
  title: string,
  options: CollectorFetchOptions,
): Promise<CanonicalDetailEvidence> {
  const response = await fetchTextWithStatus(url, {
    ...options,
    allowedHosts: [new URL(url).hostname],
    allowedHostRelation: "exact",
    headers: {
      Accept: "text/html, application/xhtml+xml",
      ...options.headers,
    },
  });
  const body = normalizedSearchText(response.text);
  const titleMatch = body.includes(normalizedSearchText(title));
  if (!titleMatch) {
    throw new CollectorError(
      "Canonical detail returned HTTP 200 but did not contain the source title",
      "invalid_response",
      response.status,
    );
  }
  return {
    verified: true,
    status: response.status,
    pay: dayforceStatedPay(response.text),
  };
}

function olderThan(
  value: string | null | undefined,
  ageMs: number,
  now: number,
): boolean {
  if (!value) {
    return false;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && now - timestamp > ageMs;
}

/** One opening reposted under a new jobId shares employer, title, and place. */
function repostKey(posting: RawJobPosting): string {
  return [posting.employer, posting.title, posting.location]
    .map((part) => (stringValue(part) ?? "").replace(/\s+/g, " ").toLowerCase())
    .join("|");
}

function timestampMs(value: string | null | undefined): number {
  const timestamp = Date.parse(value ?? "");
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

/** The copy still accepting applications, then the newer one. */
function preferredRepost(
  left: RawJobPosting,
  right: RawJobPosting,
): RawJobPosting {
  const leftOpen = left.freshness !== "expired";
  const rightOpen = right.freshness !== "expired";
  if (leftOpen !== rightOpen) {
    return leftOpen ? left : right;
  }
  return timestampMs(left.postedAt) > timestampMs(right.postedAt)
    ? left
    : right;
}

function evidenceWithUnknownFreshness(
  evidence: CollectorEvidence,
  result: CollectorResult,
  unknownCount: number,
): CollectorResult {
  if (unknownCount === 0) {
    return result;
  }
  const partialReasons = [
    ...(evidence.partialReasons ?? []),
    "Canonical detail verification is missing for one or more jobs; accepting status alone is not publishable freshness evidence.",
  ];
  result.evidence = { ...evidence, partialReasons };
  result.partial = true;
  result.status = result.jobs.length > 0 ? "partial" : "failed";
  return result;
}

export async function collectConsiderJobsResult(
  config: ConsiderCollectorConfig = {},
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const source = buildSource(
    config,
    "consider:43north",
    stringValue(config.source?.sourceUrl) ??
      stringValue(config.sourceUrl) ??
      CONSIDER_SOURCE_URL,
    "Consider/Mendel Boards",
  );
  const pageSize = boundedInteger(
    config.pageSize,
    CONSIDER_DEFAULT_PAGE_SIZE,
    CONSIDER_DEFAULT_PAGE_SIZE,
  );
  const maxPages = boundedInteger(
    config.maxPages,
    CONSIDER_DEFAULT_MAX_PAGES,
    CONSIDER_MAX_PAGES,
  );
  const maxJobs = boundedInteger(
    config.maxJobs,
    pageSize * maxPages,
    pageSize * maxPages,
  );
  const allowedHosts = config.allowedApplyHosts ?? CONSIDER_ALLOWED_APPLY_HOSTS;
  const verifyDetails = config.verifyCanonicalDetails ?? false;
  const maxCanonicalDetails = boundedInteger(
    config.maxCanonicalDetails,
    20,
    50,
  );
  const jobs: RawJobPosting[] = [];
  const detailFailures: CollectorDetailFailure[] = [];
  const failures: CollectorFailure[] = [];
  const seenIds = new Set<string>();
  const seenCursors = new Set<string>();
  let pagesFetched = 0;
  let httpStatus: number | null = null;
  let sourceTotal: number | null = null;
  let acceptingCount = 0;
  let policyRejectedCount = 0;
  let staleAcceptingCount = 0;
  let staleRejectedCount = 0;
  let unverifiedStaleCount = 0;
  let repostDuplicateCount = 0;
  let repeatedRowCount = 0;
  const repostIndex = new Map<string, number>();
  const now = (config.now ?? new Date()).getTime();
  let canonicalDetailVerifiedCount = 0;
  let nextMeta: { size: number; sequence?: string } = { size: pageSize };
  let hasMore = false;
  let truncated = false;

  let session: ConsiderSession;
  try {
    session = await establishConsiderSession(
      source.sourceUrl ?? CONSIDER_SOURCE_URL,
      options,
    );
  } catch (error) {
    failures.push(collectorFailure(error, "listing", source.sourceUrl));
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
      acceptingCount,
      policyRejectedCount,
      canonicalDetailVerifiedCount,
      freshnessUnknownCount: 0,
      staleAcceptingCount,
      partialReasons: [],
      notes: [],
    };
    return result;
  }

  for (let page = 0; page < maxPages && jobs.length < maxJobs; page += 1) {
    let parsed: ConsiderPage;
    try {
      const response = await fetchJsonWithStatus<unknown>(
        CONSIDER_JOBS_ENDPOINT,
        {
          ...options,
          allowedHosts: FORTY_THREE_NORTH_ACCESS.allowedSourceHosts,
          allowedHostRelation: "exact" as const,
          method: "POST",
          maxResponseBytes:
            options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Cookie: session.cookie,
            "X-CSRF-Token": session.csrfToken,
            ...options.headers,
          },
          body: JSON.stringify({
            meta: nextMeta,
            board: { id: CONSIDER_BOARD_ID, isParent: true },
            query: {},
            grouped: false,
            parentSlug: CONSIDER_PARENT_SLUG,
          }),
        },
      );
      httpStatus = response.status;
      pagesFetched += 1;
      parsed = considerPagePayload(response.data, pageSize);
    } catch (error) {
      failures.push(collectorFailure(error, "listing", CONSIDER_JOBS_ENDPOINT));
      break;
    }

    if (sourceTotal === null) {
      sourceTotal = parsed.total;
    } else if (sourceTotal !== parsed.total) {
      failures.push({
        kind: "response",
        code: "invalid_response",
        message: `Consider total changed from ${sourceTotal} to ${parsed.total}`,
        httpStatus,
        url: CONSIDER_JOBS_ENDPOINT,
        externalId: null,
      });
      truncated = true;
      break;
    }

    for (const row of parsed.jobs) {
      if (jobs.length >= maxJobs) {
        break;
      }
      const externalId = considerJobId(row);
      if (!externalId || seenIds.has(externalId)) {
        if (externalId) {
          repeatedRowCount += 1;
        } else {
          failures.push({
            kind: "response",
            code: "invalid_response",
            message: "Consider job was missing jobId and was quarantined",
            httpStatus,
            url: CONSIDER_JOBS_ENDPOINT,
            externalId: null,
          });
        }
        continue;
      }
      seenIds.add(externalId);
      const status = stringField(
        recordValue(row["applicationWindow"]),
        "status",
      );
      if (status === "accepting") {
        acceptingCount += 1;
        if (olderThan(stringField(row, "timeStamp"), STALE_TIMESTAMP_MS, now)) {
          staleAcceptingCount += 1;
        }
      }

      let posting: RawJobPosting;
      try {
        posting = considerRawPosting(config, source, row, allowedHosts);
      } catch (error) {
        if (
          error instanceof CollectorError &&
          error.code === "unapproved_host"
        ) {
          policyRejectedCount += 1;
        }
        failures.push(
          collectorFailure(error, "detail", CONSIDER_JOBS_ENDPOINT, externalId),
        );
        continue;
      }
      if (olderThan(posting.postedAt, STALE_TIMESTAMP_MS, now)) {
        staleRejectedCount += 1;
        continue;
      }

      if (
        verifyDetails &&
        canonicalDetailVerifiedCount < maxCanonicalDetails &&
        posting.applicationUrl &&
        posting.title
      ) {
        try {
          const detail = await verifyCanonicalDetail(
            posting.applicationUrl,
            posting.title,
            options,
          );
          posting.freshness = "current";
          posting.pay ??= detail.pay;
          canonicalDetailVerifiedCount += 1;
        } catch (error) {
          const failure = collectorFailure(
            error,
            "detail",
            posting.applicationUrl,
            externalId,
          );
          detailFailures.push({ ...failure, kind: "detail" });
          if (isGoneDetail(failure)) {
            continue;
          }
          // Not gone, but not confirmed either: only a recent listing
          // stands on the board's word alone.
          if (olderThan(posting.postedAt, UNVERIFIED_STALE_MS, now)) {
            unverifiedStaleCount += 1;
            continue;
          }
        }
      }
      // A repost is dated: undated listings are never merged on title alone.
      const key = Number.isFinite(timestampMs(posting.postedAt))
        ? repostKey(posting)
        : null;
      const earlier = key === null ? undefined : repostIndex.get(key);
      const kept = earlier === undefined ? undefined : jobs[earlier];
      if (earlier !== undefined && kept) {
        repostDuplicateCount += 1;
        if (preferredRepost(posting, kept) === posting) {
          jobs[earlier] = posting;
        }
        continue;
      }
      if (key !== null) {
        repostIndex.set(key, jobs.length);
      }
      jobs.push(posting);
    }

    const sequence = parsed.meta.sequence;
    if (!sequence || parsed.jobs.length === 0) {
      hasMore = false;
      break;
    }
    if (seenCursors.has(sequence)) {
      failures.push({
        kind: "response",
        code: "truncated",
        message: "Consider response repeated a cursor; pagination stopped",
        httpStatus,
        url: CONSIDER_JOBS_ENDPOINT,
        externalId: null,
      });
      truncated = true;
      hasMore = false;
      break;
    }
    seenCursors.add(sequence);
    nextMeta = parsed.meta;
    hasMore = true;
  }

  const listingFailed = failures.some((failure) => failure.kind === "listing");
  if (hasMore && !truncated && !listingFailed) {
    truncated = true;
    failures.push({
      kind: "listing",
      code: "truncated",
      message: `Consider pagination reached the ${maxPages}-page safety bound`,
      httpStatus,
      url: CONSIDER_JOBS_ENDPOINT,
      externalId: null,
    });
  }

  const freshnessUnknownCount = jobs.filter(
    (job) => job.freshness !== "current",
  ).length;
  const evidence: CollectorEvidence = {
    sourceTotal,
    acceptingCount,
    policyRejectedCount,
    canonicalDetailVerifiedCount,
    freshnessUnknownCount,
    staleAcceptingCount,
    staleRejectedCount,
    unverifiedStaleCount,
    repostDuplicateCount,
    repeatedRowCount,
    partialReasons: [],
    notes: [
      "Consider applicationWindow.status=accepting is retained as source evidence but is not sufficient to mark a posting current.",
      "Salary is published only when Consider flags it isOriginal=true (employer-posted, provenance disclosed); estimated or unflagged ranges are dropped. When the board gives none, pay comes from the salary fields on the employer's own Dayforce page.",
      `Listings older than ${STALE_TIMESTAMP_MS / DAY_MS} days, or older than ${UNVERIFIED_STALE_MS / DAY_MS} days with a failed detail check, are not published; a repost keeps only its newest copy.`,
    ],
  };
  if (verifyDetails && jobs.length > maxCanonicalDetails) {
    evidence.partialReasons?.push(
      `Canonical detail verification was bounded to ${maxCanonicalDetails} jobs.`,
    );
  }

  let result = collectorResult(
    jobs,
    pagesFetched,
    httpStatus,
    detailFailures,
    failures,
    truncated,
  );
  result.evidence = evidence;
  result = evidenceWithUnknownFreshness(
    evidence,
    result,
    freshnessUnknownCount,
  );
  return result;
}

interface ConsiderScanCompleteness {
  complete: boolean;
  reason: string | null;
}

/**
 * A board scan is complete when every row the board reported was either
 * collected or deliberately left out (host policy, age, a repost) or repeats a
 * posting already read: Consider's total counts a posting it lists twice. One
 * excluded listing must not demote the whole board to a partial scan.
 */
export function considerScanCompleteness(
  result: CollectorResult,
): ConsiderScanCompleteness {
  const sourceTotal = result.evidence?.sourceTotal ?? null;
  const acceptingCount = result.evidence?.acceptingCount ?? null;
  const policyRejectedCount = result.evidence?.policyRejectedCount ?? 0;
  const excludedCount =
    policyRejectedCount +
    (result.evidence?.staleRejectedCount ?? 0) +
    (result.evidence?.unverifiedStaleCount ?? 0) +
    (result.evidence?.repostDuplicateCount ?? 0);
  const collected = result.jobs.length;
  const repeated = result.evidence?.repeatedRowCount ?? 0;
  const listingFailed = result.failures.some(
    (failure) => failure.kind === "listing",
  );
  const complete =
    sourceTotal !== null &&
    !result.truncated &&
    !listingFailed &&
    acceptingCount !== null &&
    acceptingCount + repeated === sourceTotal &&
    collected + excludedCount + repeated === sourceTotal;
  if (complete) {
    return { complete, reason: null };
  }
  const failures = result.failures
    .slice(0, 3)
    .map((failure) => failure.message)
    .join("; ");
  return {
    complete,
    reason: [
      `incomplete board scan: source=${sourceTotal}, accepting=${acceptingCount}, collected=${collected}, policyRejected=${policyRejectedCount}, excluded=${excludedCount}`,
      failures,
    ]
      .filter(Boolean)
      .join(" — "),
  };
}

/**
 * The board scan, with each listing filled in from the posting it links to.
 * The board lists roles without their text, and often without their
 * employment type; each employer's own hiring system has both. A posting that
 * can't be read keeps whatever the board supplied, if any.
 */
async function collectConsiderBoard(
  config: ConsiderCollectorConfig,
  options: CollectorFetchOptions,
): Promise<CollectorResult> {
  const result = await collectConsiderJobsResult(config, options);
  const goneLinks: string[] = [];
  const jobs = await mapLimited(
    result.jobs,
    LINKED_POSTING_CONCURRENCY,
    async (raw): Promise<RawJobPosting> => {
      const linked = raw.applicationUrl
        ? await linkedPosting(raw.applicationUrl, {
            ...options,
            timeoutMs: LINKED_POSTING_TIMEOUT_MS,
          }).catch((error) => {
            if (
              raw.externalId &&
              error instanceof CollectorError &&
              isGoneHttpError(error)
            ) {
              goneLinks.push(raw.externalId);
            }
            return null;
          })
        : null;
      return {
        ...raw,
        description: linked?.description ?? raw.description ?? null,
        employmentType: raw.employmentType ?? linked?.employmentType ?? null,
        // A listing the board shows as accepting is current until its posting
        // says otherwise; one with a closed window stays expired.
        freshness: raw.freshness === "unknown" ? "current" : raw.freshness,
      };
    },
  );
  return {
    ...result,
    jobs,
    goneLinks,
    accounted: considerScanCompleteness(result),
  };
}

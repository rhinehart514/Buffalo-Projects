import { NextResponse } from "next/server";

import {
  SUPPORTED_COLLECTOR_CONFIGS,
  type RuntimeCollectorConfig as GeneratedCollectorConfig,
} from "@/jobs/collectorConfigs";
import {
  getCollector,
  type CollectorFetchOptions,
  type CollectorName,
} from "@/jobs/collectors";
import { normalizeJobPosting } from "@/jobs/normalize";
import type { RawJobPosting, RawJobSource } from "@/jobs/types";
import { normalizeSafeUrl } from "@/jobs/urlSafety";
import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  writeJobPostingCache,
  type JobSourceScanMetadata,
} from "@/services/jobSupplyService";

const TOTAL_BUDGET_MS = 50_000;
const SOURCE_BUDGET_MS = 8_000;
const CACHE_WRITE_BUDGET_MS = 4_000;
const MAX_CONCURRENCY = 4;

// Leave ten seconds of platform headroom over the bounded ingest budget.
export const maxDuration = 60;

interface SupportedCollectorConfig {
  source: RawJobSource;
  collector: CollectorName;
  config: GeneratedCollectorConfig;
  endpoint: string;
  stableIdField: string;
  detailUrlField: string;
}

type SupportedCollector = (
  config: GeneratedCollectorConfig,
  options?: CollectorFetchOptions,
) => Promise<unknown>;

interface CollectorScan {
  jobs: RawJobPosting[];
  status: "complete" | "partial" | "failed" | null;
  httpStatus: number | null;
  pagesFetched: number | null;
  partial: boolean;
  detailFailures: number;
  failures: number;
  activeListingCount: number | null;
  listLevelActiveEvidence: boolean | null;
}

type SourceResultStatus = "written" | "failed" | "quarantined" | "skipped";

interface SourceResult {
  sourceId: string;
  organization: string;
  collector: CollectorName;
  status: SourceResultStatus;
  observed: number;
  normalized: number;
  written: number;
  httpStatus: number | null;
  pagesFetched: number | null;
  partial: boolean;
  detailFailures: number;
  failures: number;
  collectorStatus: "complete" | "partial" | "failed" | null;
  reason: string | null;
}

interface RuntimeSummary {
  plannedSources: number;
  attemptedSources: number;
  writtenSources: number;
  failedSources: number;
  quarantinedSources: number;
  skippedSources: number;
  jobsObserved: number;
  jobsNormalized: number;
  jobsWritten: number;
  activeEvidenceSources: number;
  partialSources: number;
  detailFailureSources: number;
  elapsedMs: number;
  concurrencyCap: number;
  totalBudgetMs: number;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function sourceIdFor(config: SupportedCollectorConfig): string {
  return stringValue(config.config.sourceId) ?? config.config.canonicalSourceId;
}

function organizationFor(config: SupportedCollectorConfig): string {
  return (
    stringValue(config.config.organization) ??
    stringValue(config.source.organization) ??
    sourceIdFor(config)
  );
}

function collectorName(
  adapter: GeneratedCollectorConfig["adapter"],
): CollectorName {
  switch (adapter) {
    case "workday-cxs":
      return "workday";
    case "greenhouse-board-api":
      return "greenhouse";
    case "lever-postings-api":
      return "lever";
    case "jsonld":
      return "jsonLd";
  }
}

function endpointFor(config: GeneratedCollectorConfig): string {
  switch (config.adapter) {
    case "workday-cxs":
      return `${config.host.replace(/\/+$/, "")}/wday/cxs/${encodeURIComponent(
        config.tenant,
      )}/${encodeURIComponent(config.board)}/jobs`;
    case "greenhouse-board-api":
      return `${(
        config.apiBaseUrl ?? "https://boards-api.greenhouse.io/v1/boards"
      ).replace(/\/+$/, "")}/${encodeURIComponent(config.boardToken)}/jobs`;
    case "lever-postings-api":
      return `${(
        config.apiBaseUrl ?? "https://api.lever.co/v0/postings"
      ).replace(/\/+$/, "")}/${encodeURIComponent(config.companySlug)}`;
    case "jsonld":
      return config.url;
  }
}

function stableIdFieldFor(
  adapter: GeneratedCollectorConfig["adapter"],
): string {
  switch (adapter) {
    case "workday-cxs":
      return "jobPostings[].externalPath|bulletFields[]";
    case "greenhouse-board-api":
      return "jobs[].id|internal_job_id";
    case "lever-postings-api":
      return "posting.id";
    case "jsonld":
      return "JobPosting.identifier.value|url";
  }
}

function detailUrlFieldFor(
  adapter: GeneratedCollectorConfig["adapter"],
): string {
  switch (adapter) {
    case "workday-cxs":
      return "externalPath|externalUrl";
    case "greenhouse-board-api":
      return "absolute_url|url";
    case "lever-postings-api":
      return "hostedUrl|url";
    case "jsonld":
      return "JobPosting.url";
  }
}

/** The generated supported-config file is the deterministic collector allow-list. */
function generatedSupportedCollectorConfigs(): SupportedCollectorConfig[] {
  return SUPPORTED_COLLECTOR_CONFIGS.map((config) => ({
    source: config.source,
    collector: collectorName(config.adapter),
    config,
    endpoint: endpointFor(config),
    stableIdField: stableIdFieldFor(config.adapter),
    detailUrlField: detailUrlFieldFor(config.adapter),
  }));
}

function hostnameFor(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function allowedHost(
  config: SupportedCollectorConfig,
  candidate: string,
): boolean {
  const allowed = new Set<string>();
  const sourceHost = hostnameFor(config.source.sourceUrl);
  const endpointHost = hostnameFor(config.endpoint);
  if (sourceHost) {
    allowed.add(sourceHost);
  }
  if (endpointHost) {
    allowed.add(endpointHost);
  }
  if (config.collector === "greenhouse") {
    allowed.add("greenhouse.io");
  }
  if (config.collector === "lever") {
    allowed.add("lever.co");
  }
  return (
    normalizeSafeUrl(candidate, {
      allowedHosts: [...allowed],
      allowedHostRelation: "subdomain",
    }) !== null
  );
}

function postingUrlsAllowed(
  config: SupportedCollectorConfig,
  posting: RawJobPosting,
): boolean {
  const candidates = [posting.url, posting.applicationUrl]
    .map(stringValue)
    .filter((value): value is string => value !== null);
  return candidates.every((candidate) => allowedHost(config, candidate));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function firstMetadataValue(
  record: Record<string, unknown>,
  metadata: Record<string, unknown>,
  keys: readonly string[],
): unknown {
  for (const key of keys) {
    const direct = record[key];
    if (direct !== undefined && direct !== null) {
      return direct;
    }
    const nested = metadata[key];
    if (nested !== undefined && nested !== null) {
      return nested;
    }
  }
  return undefined;
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
  }
  return null;
}

function booleanValue(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function nestedMetadata(
  record: Record<string, unknown>,
): Record<string, unknown> {
  for (const key of ["metadata", "scan", "meta"] as const) {
    const candidate = record[key];
    if (isRecord(candidate)) {
      return candidate;
    }
  }
  return {};
}

function collectorScan(value: unknown): CollectorScan | null {
  const arrayJobs = Array.isArray(value) ? (value as RawJobPosting[]) : null;
  const record = arrayJobs
    ? (arrayJobs as unknown as Record<string, unknown>)
    : isRecord(value)
      ? value
      : null;
  if (!record) {
    return null;
  }

  const metadata = arrayJobs ? record : nestedMetadata(record);
  const jobsValue =
    arrayJobs ??
    firstMetadataValue(record, metadata, ["jobs", "postings", "listings"]);
  if (!Array.isArray(jobsValue)) {
    return null;
  }

  const httpStatusValue = firstMetadataValue(record, metadata, [
    "httpStatus",
    "statusCode",
    "responseStatus",
  ]);
  const statusValue = firstMetadataValue(record, metadata, ["status"]);
  const statusRecord = isRecord(httpStatusValue)
    ? httpStatusValue
    : isRecord(statusValue)
      ? statusValue
      : null;
  const statusText =
    typeof statusValue === "string" &&
    ["complete", "partial", "failed"].includes(statusValue)
      ? (statusValue as "complete" | "partial" | "failed")
      : null;
  const httpStatus =
    numberValue(httpStatusValue) ??
    numberValue(statusValue) ??
    (statusRecord ? numberValue(statusRecord["code"]) : null);
  const detailFailureValue = firstMetadataValue(record, metadata, [
    "detailFailures",
    "detailFailureCount",
    "detailsFailed",
    "failedDetails",
  ]);
  const detailFailures = Array.isArray(detailFailureValue)
    ? detailFailureValue.length
    : Math.max(0, numberValue(detailFailureValue) ?? 0);
  const failuresValue = firstMetadataValue(record, metadata, [
    "failures",
    "failureCount",
  ]);
  const failures = Array.isArray(failuresValue)
    ? failuresValue.length
    : Math.max(0, numberValue(failuresValue) ?? 0);
  const partialValue = booleanValue(
    firstMetadataValue(record, metadata, ["partial", "isPartial"]),
  );
  const completeValue = booleanValue(
    firstMetadataValue(record, metadata, ["complete", "isComplete"]),
  );
  const partial =
    partialValue ??
    (completeValue === null
      ? httpStatus === 206 ||
        statusText === "partial" ||
        statusText === "failed"
      : !completeValue);
  const activeListingValue = firstMetadataValue(record, metadata, [
    "activeListingCount",
    "activeListings",
    "listLevelActiveCount",
  ]);
  const activeListingCount = numberValue(activeListingValue);
  const listEvidenceValue = booleanValue(
    firstMetadataValue(record, metadata, [
      "listLevelActiveEvidence",
      "listActiveEvidence",
      "activeEvidence",
      "hasActiveListings",
    ]),
  );
  const listLevelActiveEvidence =
    listEvidenceValue ??
    (activeListingCount === null ? null : activeListingCount > 0);

  return {
    jobs: jobsValue as RawJobPosting[],
    status: statusText,
    httpStatus,
    pagesFetched: numberValue(
      firstMetadataValue(record, metadata, [
        "pagesFetched",
        "pageCount",
        "pages",
      ]),
    ),
    partial: partial || detailFailures > 0 || failures > 0,
    detailFailures,
    failures,
    activeListingCount,
    listLevelActiveEvidence,
  };
}

function validCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function dateOnlyDeadline(
  year: number,
  month: number,
  day: number,
): Date | null {
  if (!validCalendarDate(year, month, day)) {
    return null;
  }
  return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
}

interface ParsedDeadline {
  value: Date;
  dateOnly: boolean;
}

function parseDeadline(value: string): ParsedDeadline | null {
  const deadline = stringValue(value);
  if (
    !deadline ||
    /\b(?:open|rolling|ongoing|until filled|none)\b/i.test(deadline)
  ) {
    return null;
  }

  const isoDate = deadline.match(
    /\b(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?\b/,
  );
  if (isoDate?.[1] && isoDate[2] && isoDate[3]) {
    const year = Number(isoDate[1]);
    const month = Number(isoDate[2]);
    const day = Number(isoDate[3]);
    if (!validCalendarDate(year, month, day)) {
      return null;
    }
    if (!isoDate[4]) {
      const value = dateOnlyDeadline(year, month, day);
      return value ? { value, dateOnly: true } : null;
    }
    const hour = Number(isoDate[4]);
    const minute = Number(isoDate[5]);
    const second = Number(isoDate[6] ?? 0);
    if (hour > 23 || minute > 59 || second > 59) {
      return null;
    }
    const parsed = new Date(isoDate[0]);
    return Number.isNaN(parsed.getTime())
      ? null
      : { value: parsed, dateOnly: false };
  }

  const usDate = deadline.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (usDate?.[1] && usDate[2] && usDate[3]) {
    const value = dateOnlyDeadline(
      Number(usDate[3]),
      Number(usDate[1]),
      Number(usDate[2]),
    );
    return value ? { value, dateOnly: true } : null;
  }

  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  if (!/(?:T|\s)\d{1,2}:\d{2}/.test(deadline)) {
    const value = dateOnlyDeadline(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth() + 1,
      parsed.getUTCDate(),
    );
    return value ? { value, dateOnly: true } : null;
  }
  return { value: parsed, dateOnly: false };
}

function dateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function hasActiveEvidence(
  posting: ReturnType<typeof normalizeJobPosting>,
  now: Date,
): boolean {
  if (posting.freshness !== "current") {
    return false;
  }
  const deadline = stringValue(posting.deadline);
  if (
    !deadline ||
    /\b(?:open|rolling|ongoing|until filled|none)\b/i.test(deadline)
  ) {
    return true;
  }
  const parsed = parseDeadline(deadline);
  if (!parsed) {
    return false;
  }
  return parsed.dateOnly
    ? dateKey(parsed.value) >= dateKey(now)
    : parsed.value.getTime() > now.getTime();
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sourceResult(
  config: SupportedCollectorConfig,
  status: SourceResultStatus,
  fields: Pick<SourceResult, "observed" | "normalized" | "written">,
  reason: string | null,
  scan: CollectorScan | null = null,
): SourceResult {
  return {
    sourceId: sourceIdFor(config),
    organization: organizationFor(config),
    collector: config.collector,
    status,
    ...fields,
    httpStatus: scan?.httpStatus ?? null,
    pagesFetched: scan?.pagesFetched ?? null,
    partial: scan?.partial ?? false,
    detailFailures: scan?.detailFailures ?? 0,
    failures: scan?.failures ?? 0,
    collectorStatus: scan?.status ?? null,
    reason,
  };
}

function scanMetadata(
  config: SupportedCollectorConfig,
  now: string,
  activeEvidence: boolean,
  scan: CollectorScan,
): JobSourceScanMetadata {
  return {
    deterministicNormalization: true,
    activeEvidence,
    collector: config.collector,
    method: config.collector === "workday" ? "POST" : "GET",
    endpoint: config.endpoint,
    responseFormat: config.collector === "jsonLd" ? "html+json-ld" : "json",
    httpStatus: scan.httpStatus,
    pagesFetched: scan.pagesFetched,
    listingsObserved: scan.jobs.length,
    activeListingCount: scan.activeListingCount,
    stableIdField: config.stableIdField,
    detailUrlField: config.detailUrlField,
    checkedAt: now,
    notes:
      scan.partial || scan.detailFailures > 0 || scan.failures > 0
        ? `status=${scan.status ?? "unknown"};partial=${scan.partial};detailFailures=${scan.detailFailures};failures=${scan.failures}`
        : null,
  };
}

async function writeCacheWithinBudget(
  input: Parameters<typeof writeJobPostingCache>[0],
  deadline: number,
): Promise<void> {
  const remaining = deadline - Date.now();
  const budget = Math.min(CACHE_WRITE_BUDGET_MS, remaining);
  if (budget <= 1) {
    throw new Error("cache-write-budget-exhausted");
  }

  const write = Promise.resolve(writeJobPostingCache(input));
  write.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      write,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("cache-write-timeout")),
          budget,
        );
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

async function runSource(
  config: SupportedCollectorConfig,
  deadline: number,
): Promise<SourceResult> {
  const sourceDeadline = Math.min(deadline, Date.now() + SOURCE_BUDGET_MS);
  const remaining = Math.max(1, sourceDeadline - Date.now());
  if (remaining <= 1) {
    return sourceResult(
      config,
      "skipped",
      { observed: 0, normalized: 0, written: 0 },
      "total-budget-exhausted",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);
  let raceTimer: ReturnType<typeof setTimeout> | null = null;
  let scan: CollectorScan | null = null;
  let normalizedCount = 0;
  let observed = 0;

  try {
    const collector = getCollector(
      config.collector,
    ) as unknown as SupportedCollector;
    const collection = Promise.resolve(
      collector(config.config, {
        signal: controller.signal,
        timeoutMs: remaining,
      }),
    );
    collection.catch(() => undefined);
    const rawJobs = await Promise.race([
      collection,
      new Promise<RawJobPosting[]>((_, reject) => {
        raceTimer = setTimeout(
          () => reject(new Error("source-timeout")),
          remaining,
        );
      }),
    ]);
    scan = collectorScan(rawJobs);
    if (!scan) {
      return sourceResult(
        config,
        "quarantined",
        { observed: 0, normalized: 0, written: 0 },
        "structural-change:collector-result",
      );
    }
    const currentScan = scan;
    observed = currentScan.jobs.length;
    if (currentScan.status === "failed") {
      return sourceResult(
        config,
        "failed",
        { observed, normalized: 0, written: 0 },
        "collector-status-failed",
        currentScan,
      );
    }
    if (
      currentScan.httpStatus !== null &&
      (currentScan.httpStatus < 200 || currentScan.httpStatus >= 300)
    ) {
      return sourceResult(
        config,
        "failed",
        { observed, normalized: 0, written: 0 },
        `upstream-status:${currentScan.httpStatus}`,
        currentScan,
      );
    }
    if (currentScan.jobs.length === 0) {
      return sourceResult(
        config,
        "quarantined",
        { observed: 0, normalized: 0, written: 0 },
        "empty-scan",
        currentScan,
      );
    }
    if (currentScan.partial && currentScan.listLevelActiveEvidence !== true) {
      return sourceResult(
        config,
        "quarantined",
        { observed, normalized: 0, written: 0 },
        "partial-scan-without-list-active-evidence",
        currentScan,
      );
    }
    if (currentScan.listLevelActiveEvidence === false) {
      return sourceResult(
        config,
        "quarantined",
        { observed, normalized: 0, written: 0 },
        "list-level-active-evidence-negative",
        currentScan,
      );
    }
    if (
      currentScan.jobs.some((posting) => !postingUrlsAllowed(config, posting))
    ) {
      return sourceResult(
        config,
        "quarantined",
        { observed, normalized: 0, written: 0 },
        "unsafe-url-or-host",
        currentScan,
      );
    }

    const now = new Date();
    let normalized;
    try {
      normalized = currentScan.jobs.map((posting) =>
        normalizeJobPosting({
          ...posting,
          source: posting.source ?? config.config.source,
          sourceId: posting.sourceId ?? sourceIdFor(config),
        }),
      );
      normalizedCount = normalized.length;
    } catch (error) {
      return sourceResult(
        config,
        "quarantined",
        { observed, normalized: normalizedCount, written: 0 },
        `structural-change:${errorMessage(error)}`,
        scan,
      );
    }

    const activeIndexes = normalized
      .map((posting, index) =>
        posting.title &&
        posting.applicationUrl &&
        posting.externalId &&
        hasActiveEvidence(posting, now)
          ? index
          : -1,
      )
      .filter((index): index is number => index >= 0);
    if (activeIndexes.length === 0) {
      return sourceResult(
        config,
        "quarantined",
        { observed, normalized: normalized.length, written: 0 },
        "active-evidence-missing",
        scan,
      );
    }

    const activeRawJobs = activeIndexes
      .map((index) => currentScan.jobs[index])
      .filter((posting): posting is RawJobPosting => posting !== undefined);
    const checkedAt = now.toISOString();
    const cacheScan = scanMetadata(config, checkedAt, true, currentScan);
    await writeCacheWithinBudget(
      {
        sourceId: sourceIdFor(config),
        source: config.config.source,
        postings: activeRawJobs,
        fetchedAt: checkedAt,
        status: "healthy",
        scan: cacheScan,
      },
      sourceDeadline,
    );
    return sourceResult(
      config,
      "written",
      {
        observed,
        normalized: normalized.length,
        written: activeRawJobs.length,
      },
      null,
      currentScan,
    );
  } catch (error) {
    const reason = errorMessage(error);
    return sourceResult(
      config,
      "failed",
      { observed, normalized: normalizedCount, written: 0 },
      reason.slice(0, 500),
      scan,
    );
  } finally {
    clearTimeout(timer);
    if (raceTimer) {
      clearTimeout(raceTimer);
    }
    controller.abort();
  }
}

async function runIngest(): Promise<NextResponse> {
  const startedAt = Date.now();
  const configs = generatedSupportedCollectorConfigs();
  const deadline = startedAt + TOTAL_BUDGET_MS;
  const results: SourceResult[] = [];
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      const config = configs[index];
      if (!config) {
        return;
      }
      if (Date.now() >= deadline) {
        results.push(
          sourceResult(
            config,
            "skipped",
            { observed: 0, normalized: 0, written: 0 },
            "total-budget-exhausted",
          ),
        );
        continue;
      }
      results.push(await runSource(config, deadline));
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(MAX_CONCURRENCY, Math.max(1, configs.length)) },
      () => worker(),
    ),
  );

  const summary: RuntimeSummary = {
    plannedSources: configs.length,
    attemptedSources: results.filter((result) => result.status !== "skipped")
      .length,
    writtenSources: results.filter((result) => result.status === "written")
      .length,
    failedSources: results.filter((result) => result.status === "failed")
      .length,
    quarantinedSources: results.filter(
      (result) => result.status === "quarantined",
    ).length,
    skippedSources: results.filter((result) => result.status === "skipped")
      .length,
    jobsObserved: results.reduce((total, result) => total + result.observed, 0),
    jobsNormalized: results.reduce(
      (total, result) => total + result.normalized,
      0,
    ),
    jobsWritten: results.reduce((total, result) => total + result.written, 0),
    activeEvidenceSources: results.filter(
      (result) => result.status === "written",
    ).length,
    partialSources: results.filter((result) => result.partial).length,
    detailFailureSources: results.filter((result) => result.detailFailures > 0)
      .length,
    elapsedMs: Date.now() - startedAt,
    concurrencyCap: MAX_CONCURRENCY,
    totalBudgetMs: TOTAL_BUDGET_MS,
  };

  return NextResponse.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    summary,
    sources: results,
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runIngest();
}

export const GET = POST;

import {
  normalizeImageProvenance as imageProvenance,
  normalizeImageReviewState as imageReviewState,
} from "../imageMetadata";
import type { EmploymentType, ImageReference, WorkMode } from "../schema";
import type { RawJobPosting, RawJobSource, RawLocation } from "../types";
import { normalizeSafeUrl, type UrlSafetyOptions } from "../urlSafety";

import { HostThrottle, retryAfterMs } from "./hostThrottle";
import { readResponseText as readBoundedResponseText } from "./responseBody";
import { defaultRobotsGuard, robotsRefusalMessage } from "./robots";
import {
  DEFAULT_MAX_RESPONSE_BYTES,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  type CollectorDetailFailure,
  type CollectorFailure,
  type CollectorFailureCode,
  type CollectorResult,
  type CollectorFetcher,
  type CollectorRequestOptions,
  type CollectorResponse,
  type CollectorSourceOptions,
} from "./types";

export type CollectorErrorCode = CollectorFailureCode;

export class CollectorError extends Error {
  readonly code: CollectorErrorCode;
  readonly status: number | null;
  /** The server's Retry-After, in milliseconds, when it sent one. */
  readonly retryAfterMs: number | null;

  constructor(
    message: string,
    code: CollectorErrorCode,
    status: number | null = null,
    cause?: unknown,
    retryAfterMs: number | null = null,
  ) {
    super(message, { cause });
    this.name = "CollectorError";
    this.code = code;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export function collectorFailure(
  cause: unknown,
  kind: CollectorFailure["kind"],
  url: string | null = null,
  externalId: string | null = null,
): CollectorFailure {
  if (cause instanceof CollectorError) {
    return {
      kind,
      code: cause.code,
      message: cause.message,
      httpStatus: cause.status,
      url,
      externalId,
    };
  }

  return {
    kind,
    code: "fetch",
    message: errorMessage(cause),
    httpStatus: null,
    url,
    externalId,
  };
}

/** A detail fetch that proves the posting itself is gone. */
export function isGoneDetail(failure: CollectorFailure): boolean {
  return (
    failure.kind === "detail" &&
    failure.code === "http" &&
    (failure.httpStatus === 404 || failure.httpStatus === 410)
  );
}

/** An HTTP answer that says the page itself is gone. */
export function isGoneHttpError(error: CollectorError): boolean {
  return (
    error.code === "http" && (error.status === 404 || error.status === 410)
  );
}

export function collectorResult(
  jobs: RawJobPosting[],
  pagesFetched: number,
  httpStatus: number | null,
  detailFailures: CollectorFailure[],
  failures: CollectorFailure[],
  truncated = false,
): CollectorResult {
  const unexplained = detailFailures.filter(
    (failure) => !isGoneDetail(failure),
  );
  const partial = truncated || unexplained.length > 0 || failures.length > 0;
  const details = (list: CollectorFailure[]) =>
    list.filter(
      (failure): failure is CollectorDetailFailure => failure.kind === "detail",
    );
  return {
    jobs,
    status: partial ? (jobs.length > 0 ? "partial" : "failed") : "complete",
    partial,
    truncated,
    httpStatus,
    pagesFetched,
    detailFailures: details(unexplained),
    goneDetails: details(detailFailures).filter(isGoneDetail),
    failures,
  };
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeUrl(
  value: string | null | undefined,
  baseUrl?: string,
  allowedHosts?: readonly string[],
  allowedHostRelation?: "exact" | "subdomain",
): string | null {
  const options: UrlSafetyOptions = {};
  if (baseUrl !== undefined) {
    options.baseUrl = baseUrl;
  }
  if (allowedHosts !== undefined) {
    options.allowedHosts = allowedHosts;
    options.allowedHostRelation = allowedHostRelation ?? "exact";
  }
  return normalizeSafeUrl(value, options);
}

export function safeImageReference(
  value: unknown,
  baseUrl?: string,
  sourceUrl?: string | null,
): ImageReference | null {
  if (Array.isArray(value)) {
    for (const candidate of value) {
      const image = safeImageReference(candidate, baseUrl, sourceUrl);
      if (image) {
        return image;
      }
    }
    return null;
  }

  if (typeof value === "string") {
    const url = safeUrl(value, baseUrl);
    return url
      ? {
          url,
          sourceUrl: safeUrl(sourceUrl),
          provenance: "unknown",
          reviewState: "unknown",
        }
      : null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const record = recordValue(value);
  if (!record) {
    return null;
  }
  const url = safeUrl(
    stringValue(record["url"] ?? record["image"] ?? record["imageUrl"]),
    baseUrl,
  );
  const sanitizedSourceUrl = safeUrl(
    stringValue(record["sourceUrl"]) ?? sourceUrl,
    baseUrl,
  );
  if (!url && !sanitizedSourceUrl) {
    return null;
  }

  return {
    url,
    sourceUrl: sanitizedSourceUrl,
    provenance: imageProvenance(stringValue(record["provenance"])),
    reviewState: imageReviewState(stringValue(record["reviewState"])),
  };
}

function organizationKey(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const key = value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "")
    .trim();
  return key.length > 0 ? key : null;
}

export function organizationMatches(
  actual: string | null,
  expected: string | null,
  aliases: readonly (string | null)[] = [],
): boolean {
  const actualKey = organizationKey(actual);
  if (!actualKey) {
    return false;
  }

  return [expected, ...aliases].some(
    (candidate) => organizationKey(candidate) === actualKey,
  );
}

function headersToRecord(
  headers: HeadersInit | undefined,
): Record<string, string> {
  if (!headers) {
    return {};
  }

  if (headers instanceof Headers) {
    return Object.fromEntries(headers.entries());
  }

  if (Array.isArray(headers)) {
    return Object.fromEntries(headers);
  }

  return Object.fromEntries(Object.entries(headers));
}

export function readResponseText(
  response: CollectorResponse,
  maxBytes: number,
): Promise<string> {
  return readBoundedResponseText(
    response,
    maxBytes,
    (message, code) => new CollectorError(message, code),
  );
}

function defaultFetcher(input: string, init?: RequestInit): Promise<Response> {
  if (typeof globalThis.fetch !== "function") {
    return Promise.reject(new Error("fetch is not available"));
  }
  return globalThis.fetch(input, init);
}

function validResponse(value: unknown): value is CollectorResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const response = recordValue(value);
  if (!response) {
    return false;
  }
  return (
    typeof response["ok"] === "boolean" &&
    typeof response["status"] === "number" &&
    Number.isFinite(response["status"]) &&
    typeof response["text"] === "function"
  );
}

function positiveOption(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

export type CollectorHostPolicy = Pick<
  CollectorRequestOptions,
  "allowedHosts" | "allowedHostRelation"
>;

/** Derive the exact approved host from immutable adapter endpoint config. */
export function hostPolicyForUrl(url: string): CollectorHostPolicy {
  const canonical = canonicalUrl(url);
  if (!canonical) {
    return { allowedHosts: [], allowedHostRelation: "exact" };
  }
  return {
    allowedHosts: [new URL(canonical).hostname],
    allowedHostRelation: "exact",
  };
}

function requiredHostPolicy(
  options: CollectorRequestOptions,
): CollectorHostPolicy {
  const allowedHosts = options.allowedHosts;
  if (
    !Array.isArray(allowedHosts) ||
    allowedHosts.length === 0 ||
    allowedHosts.some(
      (host) => typeof host !== "string" || host.trim().length === 0,
    ) ||
    options.allowedHostRelation === undefined
  ) {
    throw new CollectorError(
      "Collector fetch requires a non-empty approved host policy",
      "unapproved_host",
    );
  }
  return {
    allowedHosts,
    allowedHostRelation: options.allowedHostRelation,
  };
}

export interface CollectorTextResponse {
  text: string;
  status: number;
  headers: CollectorResponse["headers"];
  /** The URL that answered, after any redirects. */
  url: string;
}

function transient<E>(error: E): boolean {
  if (!(error instanceof CollectorError)) {
    return false;
  }
  if (error.code === "timeout" || error.code === "fetch") {
    return true;
  }
  return error.code === "http" && error.status !== null && error.status >= 500;
}

/** Shared by every source in the process, so one host sees one budget. */
const sharedHostThrottle = new HostThrottle();

/** First back-off after a 429 without Retry-After; doubles per repeat. */
export const RATE_LIMIT_BACKOFF_MS = 5_000;
/** A longer Retry-After fails the request instead of stalling the run. */
export const MAX_RATE_LIMIT_WAIT_MS = 30_000;
export const MAX_RATE_LIMIT_WAITS = 3;

function hostnameOf(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/**
 * Asks the host's robots.txt before the first request to `url`; a refusal
 * throws `robots_disallowed` (a rule forbids it) or `robots_unavailable`
 * (robots.txt could not be read, so the rules are unknown). Redirect hops a
 * fetch follows on its own are not re-checked; adapters that follow them
 * by hand (`redirect: "manual"`) check every hop.
 */
async function assertRobotsAllow(
  url: string,
  options: CollectorRequestOptions,
  throttle: HostThrottle,
): Promise<void> {
  // A URL the host policy refuses fails with that error, and never costs
  // the unapproved host a robots.txt request.
  let safeRequestUrl: string | null;
  try {
    const policy = requiredHostPolicy(options);
    safeRequestUrl = safeUrl(
      url,
      undefined,
      policy.allowedHosts,
      policy.allowedHostRelation,
    );
  } catch {
    return;
  }
  if (!safeRequestUrl) {
    return;
  }
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const target = new URL(safeRequestUrl);
  const verdict = await (
    options.robots ?? defaultRobotsGuard(options.fetcher)
  ).check(target.href, userAgent, {
    schedule: (hostname, task) => throttle.run(hostname, task),
  });
  if (!verdict.allowed) {
    throw new CollectorError(
      robotsRefusalMessage(target.href, userAgent, verdict),
      verdict.reason === "disallowed"
        ? "robots_disallowed"
        : "robots_unavailable",
    );
  }
}

/**
 * Fetches through the per-host throttle, after the host's robots.txt allows
 * the URL (see `assertRobotsAllow`). A 429 pauses the host's whole
 * throttle group for Retry-After (or a doubling back-off), then retries, at
 * most three times; other transient failures (5xx, timeout, network) retry
 * `retries` times.
 */
export async function fetchTextWithStatus(
  url: string,
  options: CollectorRequestOptions = {},
): Promise<CollectorTextResponse> {
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 750;
  const throttle = options.throttle ?? sharedHostThrottle;
  const hostname = hostnameOf(url);
  await assertRobotsAllow(url, options, throttle);
  let transientRetries = 0;
  let rateLimitWaits = 0;
  for (;;) {
    try {
      return hostname
        ? await throttle.run(hostname, () => fetchTextOnce(url, options))
        : await fetchTextOnce(url, options);
    } catch (error) {
      if (options.signal?.aborted) {
        throw error;
      }
      if (
        hostname &&
        error instanceof CollectorError &&
        error.code === "http" &&
        error.status === 429
      ) {
        const wait =
          error.retryAfterMs ?? RATE_LIMIT_BACKOFF_MS * 2 ** rateLimitWaits;
        if (
          rateLimitWaits >= MAX_RATE_LIMIT_WAITS ||
          wait > MAX_RATE_LIMIT_WAIT_MS
        ) {
          throw error;
        }
        rateLimitWaits += 1;
        throttle.pause(hostname, wait);
        if (options.rateLimit) {
          options.rateLimit.waits += 1;
          options.rateLimit.waitMs += wait;
        }
        continue;
      }
      if (transientRetries >= retries || !transient(error)) {
        throw error;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, retryDelayMs * 2 ** transientRetries),
      );
      transientRetries += 1;
    }
  }
}

async function fetchTextOnce(
  url: string,
  options: CollectorRequestOptions,
): Promise<CollectorTextResponse> {
  const hostPolicy = requiredHostPolicy(options);
  const safeRequestUrl = safeUrl(
    url,
    undefined,
    hostPolicy.allowedHosts,
    hostPolicy.allowedHostRelation,
  );
  if (!safeRequestUrl) {
    throw new CollectorError(
      `Collector refused URL outside the approved host policy: ${String(url)}`,
      "unapproved_host",
    );
  }

  const fetcher: CollectorFetcher = options.fetcher ?? defaultFetcher;
  const controller = new AbortController();
  const timeoutMs = positiveOption(options.timeoutMs, DEFAULT_TIMEOUT_MS);
  const maxResponseBytes = positiveOption(
    options.maxResponseBytes,
    DEFAULT_MAX_RESPONSE_BYTES,
  );
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let rejectExternal: ((reason?: unknown) => void) | null = null;
  const externalAbortPromise = options.signal
    ? new Promise<never>((_, reject) => {
        rejectExternal = reject;
      })
    : null;
  const abortExternal = () => {
    controller.abort();
    rejectExternal?.(
      new CollectorError("Collector request was aborted", "aborted"),
    );
  };

  if (options.signal?.aborted) {
    abortExternal();
  } else {
    options.signal?.addEventListener("abort", abortExternal, { once: true });
  }

  const headers = {
    Accept: "application/json, text/html;q=0.9, */*;q=0.1",
    "User-Agent": options.userAgent ?? DEFAULT_USER_AGENT,
    ...headersToRecord(options.headers),
  };
  const init: RequestInit = {
    method: options.method ?? "GET",
    headers,
    signal: controller.signal,
  };
  if (options.body !== undefined) {
    init.body = options.body;
  }
  if (options.redirect !== undefined) {
    init.redirect = options.redirect;
  }

  const fetchPromise = Promise.resolve().then(() =>
    fetcher(safeRequestUrl, init),
  );
  fetchPromise.catch(() => undefined);
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      controller.abort();
      reject(
        new CollectorError(
          `Collector request timed out after ${timeoutMs}ms`,
          "timeout",
        ),
      );
    }, timeoutMs);
  });
  const races: Promise<CollectorResponse>[] = [fetchPromise, timeoutPromise];
  if (externalAbortPromise) {
    races.push(externalAbortPromise);
  }

  try {
    const response = await Promise.race(races);
    if (!validResponse(response)) {
      throw new CollectorError(
        "Collector fetcher returned an invalid response",
        "fetch",
      );
    }
    if (response.url !== undefined && typeof response.url !== "string") {
      throw new CollectorError(
        "Collector response exposed an invalid final URL",
        "unapproved_host",
        response.status,
      );
    }
    const finalUrl = response.url?.trim();
    if (
      finalUrl &&
      !safeUrl(
        finalUrl,
        undefined,
        hostPolicy.allowedHosts,
        hostPolicy.allowedHostRelation,
      )
    ) {
      throw new CollectorError(
        `Collector response redirected outside the approved host policy: ${finalUrl}`,
        "unapproved_host",
        response.status,
      );
    }
    const handedBackRedirect =
      options.redirect === "manual" &&
      response.status >= 300 &&
      response.status < 400;
    if (!response.ok && !handedBackRedirect) {
      throw new CollectorError(
        `Collector request failed with HTTP ${response.status}`,
        "http",
        response.status,
        undefined,
        retryAfterMs(response.headers?.get("retry-after"), Date.now()),
      );
    }
    return {
      text: await readResponseText(response, maxResponseBytes),
      status: response.status,
      headers: response.headers,
      url: finalUrl || safeRequestUrl,
    };
  } catch (error) {
    if (error instanceof CollectorError) {
      throw error;
    }
    if (controller.signal.aborted) {
      const code = options.signal?.aborted ? "aborted" : "timeout";
      throw new CollectorError(
        `Collector request ${code} after ${timeoutMs}ms: ${errorMessage(error)}`,
        code,
        null,
        error,
      );
    }
    throw new CollectorError(
      `Collector request failed: ${errorMessage(error)}`,
      "fetch",
      null,
      error,
    );
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
    options.signal?.removeEventListener("abort", abortExternal);
  }
}

export async function fetchJson<T>(
  url: string,
  options: CollectorRequestOptions = {},
): Promise<T> {
  const response = await fetchTextWithStatus(url, options);
  try {
    // SAFETY: The adapter-specific collector narrows this parsed payload before reading fields.
    return JSON.parse(response.text) as T;
  } catch (error) {
    throw new CollectorError(
      `Collector response was not valid JSON: ${errorMessage(error)}`,
      "invalid_json",
      response.status,
      error,
    );
  }
}

export async function fetchJsonWithStatus<T>(
  url: string,
  options: CollectorRequestOptions = {},
): Promise<{ data: T; status: number }> {
  const response = await fetchTextWithStatus(url, options);
  try {
    // SAFETY: The adapter-specific collector narrows this parsed payload before reading fields.
    return { data: JSON.parse(response.text) as T, status: response.status };
  } catch (error) {
    throw new CollectorError(
      `Collector response was not valid JSON: ${errorMessage(error)}`,
      "invalid_json",
      response.status,
      error,
    );
  }
}

export function canonicalUrl(
  value: string | null | undefined,
  baseUrl?: string,
): string | null {
  return safeUrl(value, baseUrl);
}

export function externalIdFromUrl(
  value: string | null | undefined,
  baseUrl?: string,
): string | null {
  const canonical = canonicalUrl(value, baseUrl);
  if (!canonical) {
    return null;
  }

  const pathParts = new URL(canonical).pathname.split("/").filter(Boolean);
  const lastPart = pathParts.at(-1);
  if (!lastPart) {
    return null;
  }

  try {
    return decodeURIComponent(lastPart);
  } catch {
    return lastPart;
  }
}

export function boundedInteger(
  value: number | undefined,
  fallback: number,
  max: number,
): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(1, Math.floor(value as number)));
}

export function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function recordValue(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

export function stringField(
  record: Record<string, unknown> | null,
  ...keys: string[]
): string | null {
  for (const key of keys) {
    const value = stringValue(record?.[key]);
    if (value) {
      return value;
    }
  }
  return null;
}

export function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function buildSource(
  options: CollectorSourceOptions,
  fallbackSourceId: string,
  fallbackSourceUrl: string,
  fallbackPlatform: string,
): RawJobSource {
  const source = options.source ?? {};
  const sourceUrl =
    safeUrl(source.sourceUrl) ??
    safeUrl(source.url) ??
    safeUrl(options.sourceUrl) ??
    safeUrl(fallbackSourceUrl);
  const sourceImage = safeImageReference(source.image, sourceUrl ?? undefined);
  return {
    ...source,
    sourceId:
      stringValue(source.sourceId) ??
      stringValue(options.sourceId) ??
      fallbackSourceId,
    organization:
      stringValue(source.organization) ??
      stringValue(options.organization) ??
      null,
    sourceUrl,
    url: safeUrl(source.url),
    careersUrl: safeUrl(source.careersUrl),
    image: sourceImage,
    sourceTier: source.sourceTier ?? options.sourceTier ?? null,
    sector: source.sector ?? options.sector ?? null,
    geography: source.geography ?? options.geography ?? null,
    platform: source.platform ?? options.platform ?? fallbackPlatform,
  };
}

export function workModeFromText(value: unknown): WorkMode | null {
  const text = stringValue(value)?.toLowerCase() ?? "";
  if (text.includes("remote") || text.includes("telecommute")) {
    return "remote";
  }
  if (text.includes("hybrid")) {
    return "hybrid";
  }
  if (
    text.includes("on-site") ||
    text.includes("onsite") ||
    text.includes("on site")
  ) {
    return "onsite";
  }
  return null;
}

export function employmentTypeFromText(value: unknown): EmploymentType | null {
  // schema.org enums (FULL_TIME, PART_TIME) read like the prose forms.
  const text = stringValue(value)?.toLowerCase().replace(/_/g, " ") ?? "";
  if (text.includes("full-time") || text.includes("full time")) {
    return "full_time";
  }
  if (text.includes("part-time") || text.includes("part time")) {
    return "part_time";
  }
  if (text.includes("intern")) {
    return "internship";
  }
  if (text.includes("fellow")) {
    return "fellowship";
  }
  if (text.includes("season")) {
    return "seasonal";
  }
  if (text.includes("temporary") || text.includes("temp")) {
    return "temporary";
  }
  if (text.includes("contract")) {
    return "contract";
  }
  if (text.includes("per diem") || text.includes("per-diem")) {
    return "per_diem";
  }
  if (text.includes("civil service") || text.includes("civil-service")) {
    return "civil_service";
  }
  return null;
}

export function locationInput(value: unknown): string | RawLocation | null {
  const text = stringValue(value);
  if (text) {
    return text;
  }

  const record = recordValue(value);
  if (!record) {
    return null;
  }

  const location: RawLocation = {};
  const raw = stringValue(record["raw"]) ?? stringValue(record["display"]);
  const address =
    stringValue(record["address"]) ?? stringValue(record["streetAddress"]);
  const city =
    stringValue(record["city"]) ?? stringValue(record["addressLocality"]);
  const region =
    stringValue(record["region"]) ?? stringValue(record["addressRegion"]);
  const postalCode = stringValue(record["postalCode"]);
  const country =
    stringValue(record["country"]) ?? stringValue(record["addressCountry"]);
  if (raw) {
    location.raw = raw;
  }
  if (address) {
    location.address = address;
  }
  if (city) {
    location.city = city;
  }
  if (region) {
    location.region = region;
  }
  if (postalCode) {
    location.postalCode = postalCode;
  }
  if (country) {
    location.country = country;
  }
  return Object.keys(location).length > 0 ? location : null;
}

import type {
  EmploymentType,
  ImageProvenance,
  ImageReference,
  ImageReviewState,
  RawJobPosting,
  RawJobSource,
  RawLocation,
  WorkMode,
} from "../types";
import { normalizeSafeUrl } from "../urlSafety";

import {
  DEFAULT_MAX_RESPONSE_BYTES,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  type CollectorFailure,
  type CollectorFailureCode,
  type CollectorJobArray,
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

  constructor(
    message: string,
    code: CollectorErrorCode,
    status: number | null = null,
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = "CollectorError";
    this.code = code;
    this.status = status;
  }
}

export function collectorFailure(
  error: unknown,
  kind: CollectorFailure["kind"],
  url: string | null = null,
  externalId: string | null = null,
): CollectorFailure {
  if (error instanceof CollectorError) {
    return {
      kind,
      code: error.code,
      message: error.message,
      httpStatus: error.status,
      url,
      externalId,
    };
  }

  return {
    kind,
    code: "fetch",
    message: errorMessage(error),
    httpStatus: null,
    url,
    externalId,
  };
}

export function collectorResult(
  jobs: RawJobPosting[],
  pagesFetched: number,
  httpStatus: number | null,
  detailFailures: CollectorFailure[],
  failures: CollectorFailure[],
  truncated = false,
): CollectorResult {
  const partial = truncated || detailFailures.length > 0 || failures.length > 0;
  return {
    jobs,
    status: partial ? (jobs.length > 0 ? "partial" : "failed") : "complete",
    partial,
    truncated,
    httpStatus,
    pagesFetched,
    detailFailures: detailFailures.filter(
      (failure): failure is CollectorFailure & { kind: "detail" } =>
        failure.kind === "detail",
    ),
    failures,
  };
}

/** Preserve the original array API while exposing collection evidence safely. */
export function collectorJobsWithEvidence(
  result: CollectorResult,
): CollectorJobArray {
  const jobs = result.jobs as CollectorJobArray;
  for (const [key, value] of Object.entries(result)) {
    if (key === "jobs") {
      continue;
    }
    Object.defineProperty(jobs, key, {
      configurable: true,
      enumerable: false,
      value,
      writable: false,
    });
  }
  return jobs;
}

function errorMessage(value: unknown): string {
  return value instanceof Error ? value.message : String(value);
}

function safeUrl(
  value: unknown,
  baseUrl?: string,
  allowedHosts?: readonly string[],
  allowedHostRelation?: "exact" | "subdomain",
): string | null {
  const options = {
    ...(baseUrl === undefined ? {} : { baseUrl }),
    ...(allowedHosts === undefined
      ? {}
      : {
          allowedHosts,
          allowedHostRelation: allowedHostRelation ?? "exact",
        }),
  };
  return normalizeSafeUrl(value, options);
}

function imageProvenance(value: unknown): ImageProvenance {
  switch (value) {
    case "employer":
    case "official_careers_page":
    case "official_ats":
    case "source_page":
    case "third_party":
      return value;
    default:
      return "unknown";
  }
}

function imageReviewState(value: unknown): ImageReviewState {
  switch (value) {
    case "unreviewed":
    case "reviewed":
    case "rejected":
      return value;
    default:
      return "unknown";
  }
}

export function safeImageReference(
  value: unknown,
  baseUrl?: string,
  sourceUrl?: unknown,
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

  if (typeof value !== "object" || value === null) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const url = safeUrl(
    record["url"] ?? record["image"] ?? record["imageUrl"],
    baseUrl,
  );
  const sanitizedSourceUrl = safeUrl(record["sourceUrl"] ?? sourceUrl, baseUrl);
  if (!url && !sanitizedSourceUrl) {
    return null;
  }

  return {
    url,
    sourceUrl: sanitizedSourceUrl,
    provenance: imageProvenance(record["provenance"]),
    reviewState: imageReviewState(record["reviewState"]),
  };
}

function organizationKey(value: unknown): string | null {
  if (typeof value !== "string") {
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
  actual: unknown,
  expected: unknown,
  aliases: readonly unknown[] = [],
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
    const result: Record<string, string> = {};
    headers.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  if (Array.isArray(headers)) {
    return Object.fromEntries(headers);
  }

  return Object.fromEntries(Object.entries(headers));
}

function contentLength(response: CollectorResponse): number | null {
  const raw = response.headers?.get("content-length");
  if (!raw) {
    return null;
  }

  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

interface ReaderLike {
  read(): Promise<unknown>;
  cancel?(): Promise<void> | void;
}

function responseReader(body: unknown): ReaderLike | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const getReader = (body as { getReader?: () => unknown }).getReader;
  if (typeof getReader !== "function") {
    return null;
  }

  const reader = getReader.call(body);
  if (!reader || typeof reader !== "object") {
    return null;
  }

  const read = (reader as { read?: () => Promise<unknown> }).read;
  if (typeof read !== "function") {
    return null;
  }

  return {
    read: () => read.call(reader),
    cancel:
      typeof (reader as { cancel?: unknown }).cancel === "function"
        ? () => (reader as { cancel: () => Promise<void> }).cancel()
        : undefined,
  };
}

function chunkBytes(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

export async function readResponseText(
  response: CollectorResponse,
  maxBytes: number,
): Promise<string> {
  const advertisedLength = contentLength(response);
  if (advertisedLength !== null && advertisedLength > maxBytes) {
    throw new CollectorError(
      `Response advertises ${advertisedLength} bytes; limit is ${maxBytes}`,
      "response_too_large",
    );
  }

  const reader = responseReader(response.body);
  if (!reader) {
    if (advertisedLength === null) {
      throw new CollectorError(
        "Response has no stream and no trustworthy content-length",
        "response_too_large",
      );
    }
    const text = await response.text();
    if (typeof text !== "string") {
      throw new CollectorError(
        "Response text() did not return a string",
        "fetch",
      );
    }
    const bytes = new TextEncoder().encode(text).byteLength;
    if (bytes > maxBytes) {
      throw new CollectorError(
        `Response is ${bytes} bytes; limit is ${maxBytes}`,
        "response_too_large",
      );
    }
    return text;
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const result = await reader.read();
    if (!result || typeof result !== "object") {
      throw new CollectorError(
        "Response stream returned an invalid chunk",
        "fetch",
      );
    }

    const done = (result as { done?: unknown }).done === true;
    if (done) {
      break;
    }

    const chunk = chunkBytes((result as { value?: unknown }).value);
    if (!chunk) {
      throw new CollectorError(
        "Response stream returned an invalid chunk",
        "fetch",
      );
    }

    totalBytes += chunk.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel?.();
      throw new CollectorError(
        `Response exceeds ${maxBytes} bytes`,
        "response_too_large",
      );
    }
    chunks.push(chunk);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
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
  const response = value as Record<string, unknown>;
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
}

export async function fetchTextWithStatus(
  url: string,
  options: CollectorRequestOptions = {},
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
    if (!response.ok) {
      throw new CollectorError(
        `Collector request failed with HTTP ${response.status}`,
        "http",
        response.status,
      );
    }
    return {
      text: await readResponseText(response, maxResponseBytes),
      status: response.status,
      headers: response.headers,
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

export async function fetchText(
  url: string,
  options: CollectorRequestOptions = {},
): Promise<string> {
  const response = await fetchTextWithStatus(url, options);
  return response.text;
}

export async function fetchJson<T>(
  url: string,
  options: CollectorRequestOptions = {},
): Promise<T> {
  const response = await fetchTextWithStatus(url, options);
  try {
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

export function canonicalUrl(value: unknown, baseUrl?: string): string | null {
  return safeUrl(value, baseUrl);
}

export function externalIdFromUrl(
  value: unknown,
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
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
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
  const text = stringValue(value)?.toLowerCase() ?? "";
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
  const raw = stringField(record, "raw", "display");
  const address = stringField(record, "address", "streetAddress");
  const city = stringField(record, "city", "addressLocality");
  const region = stringField(record, "region", "addressRegion");
  const postalCode = stringField(record, "postalCode");
  const country = stringField(record, "country", "addressCountry");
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

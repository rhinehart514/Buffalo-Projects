import type { CollectorFailureCode } from "./collectionFailure";
import {
  DEFAULT_MAX_RESPONSE_BYTES,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  type CollectorFetcher,
  type CollectorRequestOptions,
  type CollectorResponse,
} from "./collectionTypes";
import { normalizeSafeUrl, type UrlSafetyOptions } from "./collectionUrl";
import {
  HostThrottle,
  isBotChallenge,
  MAX_RATE_LIMIT_WAIT_MS,
  MAX_SOURCE_RATE_LIMIT_WAIT_MS,
  rateLimitWait,
  retryAfterMs,
} from "./hostThrottle";
import { readResponseText as readBoundedResponseText } from "./responseBody";
import { defaultRobotsGuard, robotsRefusalMessage } from "./robots";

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

/** An HTTP answer that says the page itself is gone. */
export function isGoneHttpError(error: CollectorError): boolean {
  return (
    error.code === "http" && (error.status === 404 || error.status === 410)
  );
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
  const response = isRecord(value) ? value : null;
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
  const canonical = normalizeSafeUrl(url);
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

export {
  MAX_RATE_LIMIT_WAIT_MS,
  MAX_RATE_LIMIT_WAITS,
  MAX_SOURCE_RATE_LIMIT_WAIT_MS,
  RATE_LIMIT_BACKOFF_MS,
} from "./hostThrottle";

/**
 * Takes a 429 back-off on the source's behalf: pauses the host's throttle
 * group for `wait` and counts it. False when the source's total budget
 * (MAX_SOURCE_RATE_LIMIT_WAIT_MS) would be spent, so the caller gives up.
 */
function takeRateLimitWait(
  hostname: string,
  wait: number,
  options: CollectorRequestOptions,
  throttle: HostThrottle,
): boolean {
  // The group is held even when this source gives up, so the next source
  // does not walk into the same limit.
  throttle.pause(hostname, wait);
  if ((options.rateLimit?.waitMs ?? 0) + wait > MAX_SOURCE_RATE_LIMIT_WAIT_MS) {
    return false;
  }
  if (options.rateLimit) {
    options.rateLimit.waits += 1;
    options.rateLimit.waitMs += wait;
  }
  return true;
}

/**
 * The error every request to a challenged throttle group fails with. It
 * names Cloudflare so data triage files it as a bot wall, which the runbook
 * says not to work around.
 */
function challengedError(url: string, status: number | null): CollectorError {
  const target = new URL(url);
  return new CollectorError(
    `${target.host} answered with a Cloudflare bot challenge${status === null ? "" : ` (HTTP ${status})`}; not fetching ${target.pathname} or anything else on its throttle group this run`,
    "challenged",
    status,
  );
}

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
    pause: (hostname, ms) => takeRateLimitWait(hostname, ms, options, throttle),
  });
  if (!verdict.allowed) {
    if (verdict.reason === "unavailable" && verdict.challenged) {
      throttle.challenge(target.hostname);
      throw challengedError(target.href, verdict.httpStatus ?? null);
    }
    if (verdict.reason === "disallowed") {
      throw new CollectorError(
        robotsRefusalMessage(target.href, userAgent, verdict),
        "robots_disallowed",
      );
    }
    // A robots.txt that answered 429 is "try again later", never "allowed".
    throw new CollectorError(
      robotsRefusalMessage(target.href, userAgent, verdict),
      "robots_unavailable",
      verdict.httpStatus ?? null,
      undefined,
      verdict.retryAfterMs ?? null,
    );
  }
}

/**
 * Fetches through the per-host throttle, after the host's robots.txt allows
 * the URL (see `assertRobotsAllow`). A 429 pauses the host's whole
 * throttle group for Retry-After (or a doubling back-off), then retries, at
 * most three times and within the source's total back-off budget; other
 * transient failures (5xx, timeout, network) retry `retries` times. A bot
 * challenge is not retried: it closes the throttle group, and every later
 * request to the group fails at once without being sent.
 */
export async function fetchTextWithStatus(
  url: string,
  options: CollectorRequestOptions = {},
): Promise<CollectorTextResponse> {
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 750;
  const throttle = options.throttle ?? sharedHostThrottle;
  const hostname = hostnameOf(url);
  if (hostname && throttle.challenged(hostname)) {
    throw challengedError(url, null);
  }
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
        error.code === "challenged"
      ) {
        throttle.challenge(hostname);
        throw error;
      }
      if (
        hostname &&
        error instanceof CollectorError &&
        error.code === "http" &&
        error.status === 429
      ) {
        const wait = rateLimitWait(rateLimitWaits, error.retryAfterMs);
        if (wait === null) {
          // Giving up still cools the group down for the next request.
          throttle.pause(hostname, MAX_RATE_LIMIT_WAIT_MS);
          throw error;
        }
        if (!takeRateLimitWait(hostname, wait, options, throttle)) {
          throw error;
        }
        rateLimitWaits += 1;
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
    if (!response.ok && isBotChallenge(response.headers)) {
      throw challengedError(safeRequestUrl, response.status);
    }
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

import type { HostThrottle } from "./hostThrottle";
import type { RobotsGuard } from "./robotsTypes";

export const DEFAULT_USER_AGENT = "BuffaloProjectsJobsCollector/1.0";
export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

/** Minimal response contract so tests can inject a small fake without a DOM. */
export interface CollectorResponse {
  ok: boolean;
  status: number;
  statusText?: string;
  /** Final URL when the underlying fetch implementation exposes redirects. */
  url?: string;
  headers?: {
    get(name: string): string | null;
    getSetCookie?(): string[];
  };
  body?: unknown;
  text(): Promise<string>;
}

export type CollectorFetcher = (
  input: string,
  init?: RequestInit,
) => Promise<CollectorResponse>;

export interface CollectorFetchOptions {
  fetcher?: CollectorFetcher;
  timeoutMs?: number;
  maxResponseBytes?: number;
  userAgent?: string;
  signal?: AbortSignal;
  headers?: HeadersInit;
  /** Internal adapters derive this from immutable source/ATS configuration. */
  allowedHosts?: readonly string[];
  allowedHostRelation?: "exact" | "subdomain";
  /** Extra attempts after a transient failure; defaults to 1. */
  retries?: number;
  retryDelayMs?: number;
  /** Per-host limits; defaults to the process-wide shared throttle. */
  throttle?: HostThrottle;
  /** Counts HTTP 429 back-offs taken on this source's behalf. */
  rateLimit?: RateLimitWaits;
  /**
   * Decides each URL against the host's robots.txt before it is fetched;
   * defaults to the process-wide guard (see robots.ts).
   */
  robots?: RobotsGuard;
}

export interface RateLimitWaits {
  waits: number;
  waitMs: number;
}

export interface CollectorRequestOptions extends CollectorFetchOptions {
  method?: string;
  body?: BodyInit | null;
  headers?: HeadersInit;
  /**
   * `"manual"` hands a 3xx back to the adapter with its headers instead of
   * following it, for boards that set session cookies on a redirect.
   */
  redirect?: RequestRedirect;
}

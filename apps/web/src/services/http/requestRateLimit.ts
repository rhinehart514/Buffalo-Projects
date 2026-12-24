import { createMemoryLimiter } from "./memoryLimit";

import { proxyAddress } from "@/lib/http/proxyAddress";
import { ipBucket } from "@/lib/ipBucket";
import { getRateLimitConfig } from "@/services/rateLimitConfig";

export type RateLimitResult = {
  limit?: number;
  remaining?: number;
  reset?: number;
} & (
  | { allowed: true; response?: never }
  | { allowed: false; response: Response }
);

const intlFormatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const memoryLimit = createMemoryLimiter();
const getClientIdentifier = (request: Request): string => {
  const address = proxyAddress(request, "legacy-request");
  return address === "anonymous" ? address : ipBucket(address);
};

const formatRetryAfter = (msUntilReset: number): string => {
  const seconds = Math.ceil(msUntilReset / 1000);
  return intlFormatter.format(seconds, "second");
};

function limitedResult(
  reset: number,
  limit: number,
): Extract<RateLimitResult, { allowed: false }> {
  const msUntilReset = Math.max(reset - Date.now(), 0);
  const headers = new Headers({
    "Retry-After": Math.ceil(msUntilReset / 1000).toString(),
    "X-RateLimit-Limit": limit.toString(),
    "X-RateLimit-Remaining": "0",
    "X-RateLimit-Reset": Math.ceil(reset / 1000).toString(),
  });
  return {
    allowed: false,
    limit,
    remaining: 0,
    reset,
    response: new Response(
      JSON.stringify({
        error: "Too many requests. Wait a minute, then try again.",
        retryAfter: formatRetryAfter(msUntilReset),
      }),
      { status: 429, headers },
    ),
  };
}

function enforceMemoryLimit(key: string, limit?: number): RateLimitResult {
  const config = getRateLimitConfig();
  const result = memoryLimit(key, {
    limit: limit ?? config.limit,
    windowMs: config.windowMs,
    eviction: "lru",
  });
  return result.allowed
    ? {
        allowed: true,
        limit: result.limit,
        remaining: result.remaining,
        reset: result.reset,
      }
    : limitedResult(result.reset, result.limit);
}

const getScopedRateLimitKey = (request: Request, identifier: string): string =>
  `${new URL(request.url).pathname}:${identifier}`;

/**
 * Counted in this server's memory. `limit` replaces the configured budget for
 * routes an app polls and clicks through.
 */
export const enforceApiRateLimit = (
  request: Request,
  identifier?: string,
  options: { limit?: number } = {},
): Promise<RateLimitResult> =>
  Promise.resolve(
    enforceMemoryLimit(
      getScopedRateLimitKey(
        request,
        identifier ?? getClientIdentifier(request),
      ),
      options.limit,
    ),
  );

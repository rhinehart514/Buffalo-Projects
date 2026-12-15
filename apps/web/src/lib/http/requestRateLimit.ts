import type { Ratelimit } from "@upstash/ratelimit";

import { createMemoryLimiter } from "./memoryLimit";
import { proxyAddress } from "./proxyAddress";
import { distributedLimiter } from "./rateLimitBackend";

import {
  isRedisCoolingDown,
  recordRedisFailure,
  recordRedisSuccess,
  REDIS_OUTAGE_WARNING,
} from "@/lib/http/redisOutage";
import { ipBucket } from "@/lib/ipBucket";
import { getRateLimitConfig } from "@/services/rateLimitConfig";
import { logger } from "@/utils/logger";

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

/** `limit` replaces the configured budget for routes an app polls and clicks through. */
function getLimiter(limit?: number): Ratelimit | null {
  const config = getRateLimitConfig();
  return distributedLimiter({
    limit: limit ?? config.limit,
    window: `${config.windowMs} ms`,
    prefix: limit ? `${config.prefix}:n${limit}` : config.prefix,
  });
}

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

export const enforceApiRateLimit = async (
  request: Request,
  identifier?: string,
  options: { limit?: number } = {},
): Promise<RateLimitResult> => {
  try {
    const key = identifier ?? getClientIdentifier(request);
    const scopedKey = getScopedRateLimitKey(request, key);
    const limiter = getLimiter(options.limit);
    if (!limiter || isRedisCoolingDown()) {
      return enforceMemoryLimit(scopedKey, options.limit);
    }

    let result: Awaited<ReturnType<Ratelimit["limit"]>>;
    try {
      result = await limiter.limit(scopedKey);
    } catch (error) {
      if (recordRedisFailure()) {
        console.warn(REDIS_OUTAGE_WARNING, error);
      }
      return enforceMemoryLimit(scopedKey, options.limit);
    }
    recordRedisSuccess();

    if (result.success) {
      return {
        allowed: true,
        limit: result.limit,
        remaining: result.remaining,
        reset: result.reset,
      };
    }

    return limitedResult(result.reset, result.limit);
  } catch (error) {
    logger.warn("Rate limiter failed; using the in-memory fallback.", error);
    const key = identifier ?? getClientIdentifier(request);
    return enforceMemoryLimit(
      getScopedRateLimitKey(request, key),
      options.limit,
    );
  }
};

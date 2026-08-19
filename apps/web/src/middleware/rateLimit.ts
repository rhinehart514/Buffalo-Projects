import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { getRateLimitConfig } from "@/utils/env";
import { logger } from "@/utils/logger";

interface RateLimitResult {
  allowed: boolean;
  limit?: number;
  remaining?: number;
  reset?: number;
  response?: Response;
}

const intlFormatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const memoryBuckets = new Map<string, { count: number; reset: number }>();

const getClientIdentifier = (request: Request): string => {
  const vercelForwardedFor = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwardedFor) {
    return vercelForwardedFor.split(",")[0]?.trim() || "anonymous";
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const [first] = forwardedFor.split(",").map((value) => value.trim());
    if (first) {
      return first;
    }
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }

  const cfConnecting = request.headers.get("cf-connecting-ip");
  if (cfConnecting) {
    return cfConnecting;
  }

  return request.headers.get("x-client-ip") ?? "anonymous";
};

const rateLimitConfig = getRateLimitConfig();

const createLimiter = (): Ratelimit | null => {
  if (
    !rateLimitConfig.enabled ||
    !rateLimitConfig.redisUrl ||
    !rateLimitConfig.redisToken
  ) {
    return null;
  }

  return new Ratelimit({
    redis: new Redis({
      url: rateLimitConfig.redisUrl,
      token: rateLimitConfig.redisToken,
    }),
    limiter: Ratelimit.slidingWindow(
      rateLimitConfig.limit,
      `${rateLimitConfig.windowMs} ms`,
    ),
    analytics: true,
    prefix: rateLimitConfig.prefix,
  });
};

const formatRetryAfter = (msUntilReset: number): string => {
  const seconds = Math.ceil(msUntilReset / 1000);
  return intlFormatter.format(seconds, "second");
};

function limitedResult(reset: number, limit: number): RateLimitResult {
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
        error: "Too many requests. Please slow down.",
        retryAfter: formatRetryAfter(msUntilReset),
      }),
      { status: 429, headers },
    ),
  };
}

function enforceMemoryLimit(key: string): RateLimitResult {
  const now = Date.now();
  const current = memoryBuckets.get(key);
  const bucket =
    current && current.reset > now
      ? current
      : { count: 0, reset: now + rateLimitConfig.windowMs };
  bucket.count += 1;
  memoryBuckets.set(key, bucket);
  if (memoryBuckets.size > 10_000) {
    for (const [candidate, value] of memoryBuckets) {
      if (value.reset <= now) {
        memoryBuckets.delete(candidate);
      }
    }
  }
  return bucket.count > rateLimitConfig.limit
    ? limitedResult(bucket.reset, rateLimitConfig.limit)
    : {
        allowed: true,
        limit: rateLimitConfig.limit,
        remaining: Math.max(rateLimitConfig.limit - bucket.count, 0),
        reset: bucket.reset,
      };
}

export const enforceApiRateLimit = async (
  request: Request,
  identifier?: string,
): Promise<RateLimitResult> => {
  try {
    const key = identifier ?? getClientIdentifier(request);
    const memoryKey = `${new URL(request.url).pathname}:${key}`;
    const limiter = createLimiter();
    if (!limiter) {
      return enforceMemoryLimit(memoryKey);
    }

    const result = await limiter.limit(key);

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
    return enforceMemoryLimit(`${new URL(request.url).pathname}:${key}`);
  }
};

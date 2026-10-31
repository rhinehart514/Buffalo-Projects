import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { ipBucket } from "@/lib/ipBucket";
import {
  isRedisCoolingDown,
  recordRedisFailure,
  recordRedisSuccess,
  REDIS_OUTAGE_WARNING,
  UPSTASH_REQUEST_RETRY,
} from "@/lib/redisOutage";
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

interface MemoryBucket {
  count: number;
  reset: number;
}

const MEMORY_BUCKET_CAPACITY = 10_000;
const memoryBuckets = new Map<string, MemoryBucket>();

const getClientIdentifier = (request: Request): string => {
  const identifier = getClientAddress(request);
  return identifier === "anonymous" ? identifier : ipBucket(identifier);
};

const getClientAddress = (request: Request): string => {
  // These headers are only authoritative when the request passed through the
  // platform that owns them. On another deployment a caller can set all of
  // them directly and bypass an IP-based limit by rotating the value.
  if (process.env["VERCEL"] === "1") {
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

    return "anonymous";
  }

  // Cloudflare sends CF-Ray with CF-Connecting-IP. Both the deployment signal
  // and provider marker are required because callers can forge either header
  // when an unsupported origin is reachable directly.
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (
    process.env["CF_PAGES"] === "1" &&
    cfConnectingIp &&
    request.headers.get("cf-ray")
  ) {
    return cfConnectingIp.trim() || "anonymous";
  }

  return "anonymous";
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
      retry: UPSTASH_REQUEST_RETRY,
    }),
    limiter: Ratelimit.slidingWindow(
      rateLimitConfig.limit,
      `${rateLimitConfig.windowMs} ms`,
    ),
    analytics: true,
    prefix: rateLimitConfig.prefix,
  });
};

let cachedLimiter: Ratelimit | null | undefined;

const getLimiter = (): Ratelimit | null => {
  if (cachedLimiter !== undefined) {
    return cachedLimiter;
  }

  try {
    cachedLimiter = createLimiter();
  } catch (error) {
    logger.warn(
      "Rate limiter initialization failed; using the in-memory fallback.",
      error,
    );
    cachedLimiter = null;
  }

  return cachedLimiter;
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

  if (current && current.reset > now) {
    current.count += 1;
    // Map insertion order is used as a small, deterministic LRU queue. A hot
    // bucket moves to the back, so a flood of new identities cannot evict it
    // forever while the map remains bounded.
    memoryBuckets.delete(key);
    memoryBuckets.set(key, current);
    return current.count > rateLimitConfig.limit
      ? limitedResult(current.reset, rateLimitConfig.limit)
      : {
          allowed: true,
          limit: rateLimitConfig.limit,
          remaining: Math.max(rateLimitConfig.limit - current.count, 0),
          reset: current.reset,
        };
  }

  if (current) {
    memoryBuckets.delete(key);
  }

  if (memoryBuckets.size >= MEMORY_BUCKET_CAPACITY) {
    const oldestKey = memoryBuckets.keys().next().value;
    if (oldestKey !== undefined) {
      memoryBuckets.delete(oldestKey);
    }
  }

  const bucket: MemoryBucket = {
    count: 1,
    reset: now + rateLimitConfig.windowMs,
  };
  memoryBuckets.set(key, bucket);

  return bucket.count > rateLimitConfig.limit
    ? limitedResult(bucket.reset, rateLimitConfig.limit)
    : {
        allowed: true,
        limit: rateLimitConfig.limit,
        remaining: Math.max(rateLimitConfig.limit - bucket.count, 0),
        reset: bucket.reset,
      };
}

const getScopedRateLimitKey = (request: Request, identifier: string): string =>
  `${new URL(request.url).pathname}:${identifier}`;

export const enforceApiRateLimit = async (
  request: Request,
  identifier?: string,
): Promise<RateLimitResult> => {
  try {
    const key = identifier ?? getClientIdentifier(request);
    const scopedKey = getScopedRateLimitKey(request, key);
    const limiter = getLimiter();
    if (!limiter || isRedisCoolingDown()) {
      return enforceMemoryLimit(scopedKey);
    }

    let result: Awaited<ReturnType<Ratelimit["limit"]>>;
    try {
      result = await limiter.limit(scopedKey);
    } catch (error) {
      if (recordRedisFailure()) {
        console.warn(REDIS_OUTAGE_WARNING, error);
      }
      return enforceMemoryLimit(scopedKey);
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
    return enforceMemoryLimit(getScopedRateLimitKey(request, key));
  }
};

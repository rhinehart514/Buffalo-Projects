import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

import { PUBLIC_SEARCH_AI_DAILY_LIMIT } from "./publicSearchPolicy";

import { getRateLimitConfig } from "@/utils/env";
import { logger } from "@/utils/logger";

/**
 *
 * Each class maps to its own Upstash limiter keyed by (class, identifier).
 * Identifier is usually decoded.uid for authed routes, IP for public ones.
 *
 * `enforceApiRateLimit` in src/middleware/rateLimit.ts stays as the global
 * middleware-level limiter for generic api.* routes. This module gives
 * per-endpoint granularity.
 */

export type RateLimitClass =
  | "api.read" //   GET       → 120/min per uid
  | "api.write" //  POST/PATCH/PUT/DELETE → 30/min per uid
  | "api.agent" //  agent invocations     → 10/min per uid
  | "api.oauth-callback" // 5/hour per uid
  | "api.vouch-read-public" // 60/hour per IP
  | "api.vouch-public" //   5/hour per IP (vouch submit)
  | "api.handle-check-public" // 90/min per IP
  | "api.artifact-parse" // 60/min per authenticated Builder uid
  | "api.extract-public" // 10/hour per IP (paid LLM file extraction)
  | "api.map-search-public" // 60/hour per IP (AI interpretation)
  | "api.map-search-ai-day" // 5/day per IP AI budget
  | "api.cohort-interest-public" // 60/hour per IP (public cohort interest)
  | "api.admin"; //         60/min per uid

interface ClassConfig {
  limit: number;
  window: Duration;
  windowSeconds: number;
}

const CLASS_CONFIG: Record<RateLimitClass, ClassConfig> = {
  "api.read": { limit: 120, window: "60 s", windowSeconds: 60 },
  "api.write": { limit: 30, window: "60 s", windowSeconds: 60 },
  "api.agent": { limit: 10, window: "60 s", windowSeconds: 60 },
  "api.oauth-callback": { limit: 5, window: "3600 s", windowSeconds: 3600 },
  "api.vouch-read-public": {
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.vouch-public": { limit: 5, window: "3600 s", windowSeconds: 3600 },
  "api.handle-check-public": { limit: 90, window: "60 s", windowSeconds: 60 },
  "api.artifact-parse": {
    limit: 60,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.extract-public": { limit: 10, window: "3600 s", windowSeconds: 3600 },
  "api.map-search-public": {
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.map-search-ai-day": {
    limit: PUBLIC_SEARCH_AI_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  // Sized for a shared campus NAT: a roomful of people registering from one IP
  // should not be throttled, while a scripted flood still hits the ceiling.
  // App-level email deduplication keeps repeats from polluting the list.
  "api.cohort-interest-public": {
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.admin": { limit: 60, window: "60 s", windowSeconds: 60 },
};

let cachedRedis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (cachedRedis !== undefined) {
    return cachedRedis;
  }
  const cfg = getRateLimitConfig();
  if (!cfg.enabled || !cfg.redisUrl || !cfg.redisToken) {
    cachedRedis = null;
    return null;
  }
  cachedRedis = new Redis({ url: cfg.redisUrl, token: cfg.redisToken });
  return cachedRedis;
}

const limiterCache = new Map<RateLimitClass, Ratelimit | null>();

/**
 * Public routes that create state or invoke a paid model cannot become
 * unlimited just because the distributed limiter is unavailable.
 */
const LOCALLY_BOUNDED_PUBLIC_CLASSES = new Set<RateLimitClass>([
  "api.vouch-public",
  "api.extract-public",
  "api.map-search-public",
  "api.map-search-ai-day",
  "api.cohort-interest-public",
]);

interface LocalWindow {
  count: number;
  resetEpochMs: number;
}

const LOCAL_WINDOW_CAPACITY = 10_000;
const localWindows = new Map<string, LocalWindow>();

function localFallback(
  cls: RateLimitClass,
  identifier: string,
  now = Date.now(),
): RateLimitOutcome {
  const cfg = CLASS_CONFIG[cls];
  const key = `${cls}:${identifier}`;
  const current = localWindows.get(key);

  if (!current || current.resetEpochMs <= now) {
    if (localWindows.size >= LOCAL_WINDOW_CAPACITY) {
      for (const [candidateKey, window] of localWindows) {
        if (window.resetEpochMs <= now) {
          localWindows.delete(candidateKey);
        }
      }
      if (localWindows.size >= LOCAL_WINDOW_CAPACITY) {
        const oldestKey = localWindows.keys().next().value;
        if (oldestKey) {
          localWindows.delete(oldestKey);
        }
      }
    }
    const resetEpochMs = now + cfg.windowSeconds * 1000;
    localWindows.set(key, { count: 1, resetEpochMs });
    return {
      allowed: true,
      limit: cfg.limit,
      remaining: Math.max(0, cfg.limit - 1),
      resetEpochMs,
      retryAfterSeconds: 0,
    };
  }

  current.count += 1;
  const allowed = current.count <= cfg.limit;
  return {
    allowed,
    limit: cfg.limit,
    remaining: Math.max(0, cfg.limit - current.count),
    resetEpochMs: current.resetEpochMs,
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((current.resetEpochMs - now) / 1000)),
  };
}

export function getLimiter(cls: RateLimitClass): Ratelimit | null {
  if (limiterCache.has(cls)) {
    return limiterCache.get(cls) ?? null;
  }
  const redis = getRedis();
  if (!redis) {
    limiterCache.set(cls, null);
    return null;
  }
  const cfg = CLASS_CONFIG[cls];
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(cfg.limit, cfg.window),
    analytics: true,
    prefix: `bp::rl::${cls}`,
  });
  limiterCache.set(cls, limiter);
  return limiter;
}

export interface RateLimitOutcome {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetEpochMs: number;
  retryAfterSeconds: number;
  unavailable?: boolean;
}

/**
 * Check the limiter for a class + identifier. Ordinary authenticated reads
 * and writes keep their middleware safety net when Upstash is absent. Public
 * paid or side-effecting work uses a bounded process-local budget in
 * development and during a runtime outage; a production deployment missing
 * distributed limiter configuration fails closed.
 */
export async function checkRateLimit(
  cls: RateLimitClass,
  identifier: string,
): Promise<RateLimitOutcome> {
  const limiter = getLimiter(cls);
  const cfg = CLASS_CONFIG[cls];
  if (!limiter) {
    if (LOCALLY_BOUNDED_PUBLIC_CLASSES.has(cls)) {
      if (process.env.NODE_ENV === "production") {
        return {
          allowed: false,
          limit: cfg.limit,
          remaining: 0,
          resetEpochMs: Date.now() + cfg.windowSeconds * 1000,
          retryAfterSeconds: Math.max(1, cfg.windowSeconds),
          unavailable: true,
        };
      }
      return localFallback(cls, identifier);
    }
    return {
      allowed: true,
      limit: cfg.limit,
      remaining: cfg.limit,
      resetEpochMs: Date.now() + cfg.windowSeconds * 1000,
      retryAfterSeconds: 0,
    };
  }
  try {
    const result = await limiter.limit(identifier);
    return {
      allowed: result.success,
      limit: result.limit,
      remaining: result.remaining,
      resetEpochMs: result.reset,
      retryAfterSeconds: Math.max(
        0,
        Math.ceil((result.reset - Date.now()) / 1000),
      ),
    };
  } catch (err) {
    if (LOCALLY_BOUNDED_PUBLIC_CLASSES.has(cls)) {
      logger.warn(`rate limiter ${cls} errored; using local budget`, err);
      return localFallback(cls, identifier);
    }
    logger.warn(
      `rate limiter ${cls} errored; allowing authenticated request`,
      err,
    );
    return {
      allowed: true,
      limit: cfg.limit,
      remaining: cfg.limit,
      resetEpochMs: Date.now() + cfg.windowSeconds * 1000,
      retryAfterSeconds: 0,
    };
  }
}

/**
 * Convenience helper for route handlers:
 *   const rl = await enforce('api.write', decoded.uid);
 *   if (rl) return rl; // 429 NextResponse, already built
 */
export async function enforce(
  cls: RateLimitClass,
  identifier: string,
): Promise<NextResponse | null> {
  const outcome = await checkRateLimit(cls, identifier);
  if (outcome.allowed) {
    return null;
  }
  if (outcome.unavailable) {
    return NextResponse.json(
      {
        error: "Request protection is temporarily unavailable",
        code: "RATE_LIMIT_UNAVAILABLE",
        retryAfter: outcome.retryAfterSeconds,
      },
      {
        status: 503,
        headers: { "Retry-After": String(outcome.retryAfterSeconds) },
      },
    );
  }
  return NextResponse.json(
    {
      error: "Too many requests",
      code: "RATE_LIMITED",
      retryAfter: outcome.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(outcome.retryAfterSeconds),
        "X-RateLimit-Limit": String(outcome.limit),
        "X-RateLimit-Remaining": String(outcome.remaining),
        "X-RateLimit-Reset": String(Math.ceil(outcome.resetEpochMs / 1000)),
      },
    },
  );
}

/** Extract an IP identifier from a request, for public/unauthed endpoints. */
export function ipIdentifier(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const [first] = forwardedFor.split(",").map((v) => v.trim());
    if (first) {
      return `ip:${first}`;
    }
  }
  const realIp =
    request.headers.get("x-real-ip") ??
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-client-ip");
  if (realIp) {
    return `ip:${realIp}`;
  }
  return "ip:anonymous";
}

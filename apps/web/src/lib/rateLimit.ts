import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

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
  | "api.artifact-parse-public" // 60/min per IP
  | "api.extract-public" // 10/hour per IP (paid LLM file extraction)
  | "api.analytics-public-min" // 60/min per IP
  | "api.analytics-public-day" // 1000/day per IP
  | "api.events-claim-public-min" // 5/min per IP  (events GTM capture burst)
  | "api.events-claim-public-day" // 20/day per IP (events GTM capture daily)
  | "api.cohort-interest-public" // 60/hour per IP (public cohort interest)
  | "api.business-hiring-beta-public" // 20/hour per IP (business beta interest)
  | "api.admin"; //         60/min per uid

interface ClassConfig {
  limit: number;
  window: Duration;
  windowSeconds: number; // same value as `window`, for fail-open defaults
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
  "api.artifact-parse-public": {
    limit: 60,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.extract-public": { limit: 10, window: "3600 s", windowSeconds: 3600 },
  "api.analytics-public-min": {
    limit: 60,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.analytics-public-day": {
    limit: 1000,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.events-claim-public-min": {
    limit: 5,
    window: "60 s",
    windowSeconds: 60,
  },
  // Daily cap sized for a shared campus NAT: a hackathon cohort joining via
  // /join?ref= all claim from one IP — 20/day would silently drop most of
  // the cohort's event attribution.
  "api.events-claim-public-day": {
    limit: 100,
    window: "86400 s",
    windowSeconds: 86400,
  },
  // Sized for a shared campus NAT, same reasoning as the events capture above:
  // a hackathon cohort adding themselves from one IP shouldn't get throttled,
  // while a scripted flood still hits the ceiling. App-level dedup (email as
  // doc id) keeps repeats from polluting the list regardless.
  "api.cohort-interest-public": {
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.business-hiring-beta-public": {
    limit: 20,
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
}

/**
 * Check the limiter for a class + identifier. If Upstash is unconfigured
 * the call is allowed (fail-open is explicit — the middleware-level
 * limiter is the safety net in dev).
 */
export async function checkRateLimit(
  cls: RateLimitClass,
  identifier: string,
): Promise<RateLimitOutcome> {
  const limiter = getLimiter(cls);
  const cfg = CLASS_CONFIG[cls];
  if (!limiter) {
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
    logger.warn(`rate limiter ${cls} errored; allowing request`, err);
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

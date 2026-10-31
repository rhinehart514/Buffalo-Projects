import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

import { ipBucket } from "./ipBucket";
import { PUBLIC_SEARCH_AI_DAILY_LIMIT } from "./publicSearchPolicy";
import {
  isRedisCoolingDown,
  recordRedisFailure,
  recordRedisSuccess,
  REDIS_OUTAGE_WARNING,
  UPSTASH_REQUEST_RETRY,
} from "./redisOutage";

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
  | "api.organization-invite" // 10/hour per owner + organization
  | "api.project-invite" // 20/hour per inviter + Project
  | "api.write" //  POST/PATCH/PUT/DELETE → 30/min per uid
  | "api.agent" //  agent invocations     → 10/min per uid
  | "api.oauth-callback" // 5/hour per uid
  | "api.vouch-read-public" // 60/hour per IP
  | "api.vouch-public" //   5/hour per IP (vouch submit)
  | "api.handle-check-public" // 90/min per IP
  | "api.artifact-parse" // 60/min per authenticated Builder uid
  | "api.artifact-extract" // 10/hour per Builder uid (paid LLM file extraction)
  | "api.map-search-public" // 60/hour per IP (AI interpretation)
  | "api.map-search-ai-day" // 5/day per IP AI budget
  | "api.cohort-interest-public" // 60/hour per IP (public cohort interest)
  | "api.early-access-public" // 20/hour per IP (organization testing requests)
  | "api.build-season-public" // 20/hour per IP (Build Season drop sign-ups)
  | "api.shipped-public" // 60/hour per IP (ship log posts)
  | "api.job-report-public" // 20/hour per IP (wrong-listing reports)
  | "api.alerts-email-public" // 10/hour per IP (email-only alert sign-ups)
  | "api.cli-exchange" // 10/min per IP (one-time browser-to-CLI exchange)
  | "api.webhook-inbound" // 60/min per IP (inbound work writes)
  | "api.admin" //         60/min per uid
  // Global (constant-key) budgets. Call with GLOBAL_RATE_LIMIT_KEY.
  | "api.map-search-ai-global-day" // paid Ask interpretations, all visitors
  | "api.project-field-global-day" // paid Project Field requests, all visitors
  | "api.shipped-global-week" // ship log posts, all visitors
  | "api.shipped-feedback-global-week" // ship log replies, all visitors
  | "api.alerts-email-global-day" // alert confirmation emails, all visitors
  // Per-identity creation and click budgets.
  | "api.vouch-issue" // 20/day per Builder
  | "api.cohort-create" // 10/day per subject
  | "api.offering-click" // 60/hour per IP
  | "api.mcp-ip" // 120/min per IP, before any key lookup
  // Measurement admission: whether a request is counted, never whether it is served.
  | "api.outbound-click-listing" // 1/day per IP + listing + link
  | "api.outbound-click-visitor-day" // counted outbound clicks per IP per day
  | "api.search-demand-public"; // 60/hour per IP (typed-search demand beacons)

/** The identifier for classes that meter everyone together. */
export const GLOBAL_RATE_LIMIT_KEY = "global";

/** A positive integer from the environment, or the fallback. */
function envLimit(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Conservative defaults; raise them in the environment once real traffic and
 * Jev spend are measured. Each Project Field request makes up to 24 Jev calls.
 */
export const PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT = envLimit(
  "PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT",
  2_000,
);
export const PROJECT_FIELD_GLOBAL_DAILY_LIMIT = envLimit(
  "PROJECT_FIELD_GLOBAL_DAILY_LIMIT",
  200,
);
export const SHIP_LOG_GLOBAL_WEEKLY_LIMIT = envLimit(
  "SHIP_LOG_GLOBAL_WEEKLY_LIMIT",
  150,
);
/** Confirmation emails to unproven addresses protect the sender's reputation. */
export const ALERT_EMAIL_GLOBAL_DAILY_LIMIT = envLimit(
  "ALERT_EMAIL_GLOBAL_DAILY_LIMIT",
  300,
);
export const SHIP_FEEDBACK_GLOBAL_WEEKLY_LIMIT = envLimit(
  "SHIP_FEEDBACK_GLOBAL_WEEKLY_LIMIT",
  600,
);
/** Shared egress: ChatGPT and Claude connectors reach us from few IPs. */
export const MCP_IP_RATE_LIMIT_PER_MINUTE = envLimit(
  "MCP_IP_RATE_LIMIT_PER_MINUTE",
  120,
);
/**
 * Counted outbound clicks per connection per day. Organic traffic is about
 * 15–25 clicks a day site-wide; one person comparing listings stays well
 * under this, while a sweep through hundreds of listings stops counting.
 */
export const OUTBOUND_CLICKS_PER_VISITOR_DAY = envLimit(
  "OUTBOUND_CLICKS_PER_VISITOR_DAY",
  20,
);

interface ClassConfig {
  limit: number;
  window: Duration;
  windowSeconds: number;
}

const CLASS_CONFIG: Record<RateLimitClass, ClassConfig> = {
  "api.read": { limit: 120, window: "60 s", windowSeconds: 60 },
  "api.organization-invite": {
    limit: 10,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.project-invite": {
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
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
  "api.artifact-extract": { limit: 10, window: "3600 s", windowSeconds: 3600 },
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
  "api.early-access-public": {
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.build-season-public": {
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  // A room posting from one makerspace network shares an IP.
  "api.shipped-public": {
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  // Reports are rare; a shared office IP flagging a few listings stays under it.
  "api.job-report-public": {
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  // Each sign-up mails an unproven address; a household saving a few
  // searches stays well under it.
  "api.alerts-email-public": {
    limit: 10,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.cli-exchange": { limit: 10, window: "60 s", windowSeconds: 60 },
  "api.webhook-inbound": { limit: 60, window: "60 s", windowSeconds: 60 },
  "api.admin": { limit: 60, window: "60 s", windowSeconds: 60 },
  "api.map-search-ai-global-day": {
    limit: PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.project-field-global-day": {
    limit: PROJECT_FIELD_GLOBAL_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.shipped-global-week": {
    limit: SHIP_LOG_GLOBAL_WEEKLY_LIMIT,
    window: "604800 s",
    windowSeconds: 604800,
  },
  "api.shipped-feedback-global-week": {
    limit: SHIP_FEEDBACK_GLOBAL_WEEKLY_LIMIT,
    window: "604800 s",
    windowSeconds: 604800,
  },
  "api.alerts-email-global-day": {
    limit: ALERT_EMAIL_GLOBAL_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.vouch-issue": { limit: 20, window: "86400 s", windowSeconds: 86400 },
  "api.cohort-create": { limit: 10, window: "86400 s", windowSeconds: 86400 },
  "api.offering-click": { limit: 60, window: "3600 s", windowSeconds: 3600 },
  "api.mcp-ip": {
    limit: MCP_IP_RATE_LIMIT_PER_MINUTE,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.outbound-click-listing": {
    limit: 1,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.outbound-click-visitor-day": {
    limit: OUTBOUND_CLICKS_PER_VISITOR_DAY,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.search-demand-public": {
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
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
  cachedRedis = new Redis({
    url: cfg.redisUrl,
    token: cfg.redisToken,
    retry: UPSTASH_REQUEST_RETRY,
  });
  return cachedRedis;
}

const limiterCache = new Map<RateLimitClass, Ratelimit | null>();

/**
 * Email invitations, paid model calls, and public routes that create state
 * cannot become unlimited just because the distributed limiter is
 * unavailable. In production these always meter through Firestore.
 */
const LOCALLY_BOUNDED_PUBLIC_CLASSES = new Set<RateLimitClass>([
  "api.organization-invite",
  "api.project-invite",
  "api.vouch-public",
  "api.artifact-extract",
  "api.map-search-public",
  "api.map-search-ai-day",
  "api.cohort-interest-public",
  "api.early-access-public",
  "api.build-season-public",
  "api.shipped-public",
  "api.job-report-public",
  "api.alerts-email-public",
  "api.alerts-email-global-day",
  "api.cli-exchange",
  "api.webhook-inbound",
  "api.agent",
  "api.map-search-ai-global-day",
  "api.project-field-global-day",
  "api.outbound-click-listing",
  "api.outbound-click-visitor-day",
  "api.search-demand-public",
]);

/**
 * Plain reads are the only classes that stay open when Redis is absent or
 * failing; the generic middleware limiter still bounds them. Every other class
 * (writes, admin, OAuth, creation budgets) falls back to a process-local
 * budget rather than allowing the request.
 */
const FAIL_OPEN_CLASSES = new Set<RateLimitClass>([
  "api.read",
  "api.vouch-read-public",
  "api.handle-check-public",
]);

const warnedUnconfigured = new Set<RateLimitClass>();

/**
 * logger.warn is silent in production; a limiter outage must reach the logs,
 * so the fallback paths below call console.warn directly.
 */
const FALLBACK_WARNING = "[rate-limit]";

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

function unavailableOutcome(cfg: ClassConfig): RateLimitOutcome {
  return {
    allowed: false,
    limit: cfg.limit,
    remaining: 0,
    resetEpochMs: Date.now() + cfg.windowSeconds * 1000,
    retryAfterSeconds: Math.max(1, cfg.windowSeconds),
    unavailable: true,
  };
}

/**
 * Check the limiter for a class + identifier. Ordinary authenticated reads
 * and writes keep their middleware safety net when Upstash is absent. Public
 * paid or side-effecting work uses Firestore in production and a bounded
 * process-local budget in development. A failed production transaction fails closed.
 */
export async function checkRateLimit(
  cls: RateLimitClass,
  identifier: string,
): Promise<RateLimitOutcome> {
  const cfg = CLASS_CONFIG[cls];
  if (
    process.env.NODE_ENV === "production" &&
    LOCALLY_BOUNDED_PUBLIC_CLASSES.has(cls)
  ) {
    try {
      const { checkFirestoreRateLimit } = await import("./firestoreRateLimit");
      return await checkFirestoreRateLimit(
        cls,
        identifier,
        cfg.limit,
        cfg.windowSeconds,
      );
    } catch (err) {
      logger.error(`rate limiter ${cls} unavailable; failing closed`, err);
      return unavailableOutcome(cfg);
    }
  }
  const limiter = getLimiter(cls);
  if (!limiter) {
    if (!FAIL_OPEN_CLASSES.has(cls)) {
      if (
        process.env.NODE_ENV === "production" &&
        !warnedUnconfigured.has(cls)
      ) {
        warnedUnconfigured.add(cls);
        console.warn(
          `${FALLBACK_WARNING} ${cls} has no Redis limiter; using local budget`,
        );
      }
      return localFallback(cls, identifier);
    }
    return openOutcome(cfg);
  }
  // A recent failure means Redis is down; skip the slow round trip.
  if (isRedisCoolingDown()) {
    return redisUnavailableOutcome(cls, identifier, cfg);
  }
  try {
    const result = await limiter.limit(identifier);
    recordRedisSuccess();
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
    if (recordRedisFailure()) {
      console.warn(REDIS_OUTAGE_WARNING, err);
    }
    return redisUnavailableOutcome(cls, identifier, cfg);
  }
}

function openOutcome(cfg: ClassConfig): RateLimitOutcome {
  return {
    allowed: true,
    limit: cfg.limit,
    remaining: cfg.limit,
    resetEpochMs: Date.now() + cfg.windowSeconds * 1000,
    retryAfterSeconds: 0,
  };
}

/**
 * Redis is configured but failing: plain reads stay open (the middleware
 * limiter still bounds them); everything else uses the process-local budget.
 */
function redisUnavailableOutcome(
  cls: RateLimitClass,
  identifier: string,
  cfg: ClassConfig,
): RateLimitOutcome {
  return FAIL_OPEN_CLASSES.has(cls)
    ? openOutcome(cfg)
    : localFallback(cls, identifier);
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

function firstHeaderValue(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const [first] = value.split(",").map((candidate) => candidate.trim());
  return first || null;
}

/** Extract an IP identifier from a request, for public/unauthed endpoints. */
export function ipIdentifier(request: Request): string {
  if (process.env["VERCEL"] === "1") {
    const vercelForwardedFor = firstHeaderValue(
      request.headers.get("x-vercel-forwarded-for"),
    );
    if (vercelForwardedFor) {
      return `ip:${ipBucket(vercelForwardedFor)}`;
    }

    const forwardedFor = firstHeaderValue(
      request.headers.get("x-forwarded-for"),
    );
    if (forwardedFor) {
      return `ip:${ipBucket(forwardedFor)}`;
    }

    const realIp = firstHeaderValue(request.headers.get("x-real-ip"));
    if (realIp) {
      return `ip:${ipBucket(realIp)}`;
    }

    return "ip:anonymous";
  }

  const cfConnectingIp = firstHeaderValue(
    request.headers.get("cf-connecting-ip"),
  );
  if (
    process.env["CF_PAGES"] === "1" &&
    cfConnectingIp &&
    request.headers.get("cf-ray")
  ) {
    return `ip:${ipBucket(cfConnectingIp)}`;
  }

  return "ip:anonymous";
}

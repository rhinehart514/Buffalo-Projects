import type { Ratelimit, Duration } from "@upstash/ratelimit";
import { NextResponse } from "next/server";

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
import { PUBLIC_SEARCH_AI_DAILY_LIMIT } from "@/lib/publicSearchPolicy";
import { logger } from "@/utils/logger";

/**
 * Per-endpoint budgets complement the middleware limiter in requestRateLimit.ts.
 * Each class selects Firestore or Upstash; Redis failures fall back to a local
 * budget for writes while plain reads retain the middleware budget.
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
  | "api.vouch-take-back" // 20/hour per IP (a witness withdraws)
  | "api.exchange-link-read" // 120/hour per IP (the other side opens a link)
  | "api.exchange-link-move" //  20/hour per IP (the other side answers or signs)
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
  | "api.project-check-public" // 30/hour per IP (each check reads a few pages elsewhere)
  | "api.email-door-public" // 10/hour per IP (sign-in links to unproven addresses)
  | "api.email-door-address" // 5/hour per address
  | "api.cli-exchange" // 10/min per IP (one-time browser-to-CLI exchange)
  | "api.webhook-inbound" // 60/min per IP (inbound work writes)
  | "api.admin" //         60/min per uid
  // Global (constant-key) budgets. Call with GLOBAL_RATE_LIMIT_KEY.
  | "api.map-search-ai-global-day" // paid Ask interpretations, all visitors
  | "api.project-field-global-day" // paid Project Field requests, all visitors
  | "api.shipped-global-week" // ship log posts, all visitors
  | "api.shipped-feedback-global-week" // ship log replies, all visitors
  | "api.email-door-global-day" // sign-in link emails, all visitors
  | "api.vouch-issue" // 20/day per Builder
  | "api.cohort-create" // 10/day per subject
  | "api.offering-click" // 60/hour per IP
  | "api.event-lineup-public" // 300/hour per IP (a whole room shares one venue's Wi-Fi)
  | "api.event-host-request" // 5/day per account (people asking to host an event)
  | "api.waitlist-code" // 10/hour per account (room codes, so none is guessed)
  | "api.mcp-ip" // 120/min per IP, before any key lookup
  // Measurement admission: whether a request is counted, never whether it is served.
  | "api.outbound-click-listing" // 1/day per IP + listing + link
  | "api.outbound-click-visitor-day" // counted outbound clicks per IP per day
  | "api.search-demand-public"; // 60/hour per IP (typed-search demand beacons)

/** The identifier for classes that meter everyone together. */
export const GLOBAL_RATE_LIMIT_KEY = "global";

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
/** Sign-in link emails go to unproven addresses; the sender's reputation is the budget. */
export const EMAIL_DOOR_GLOBAL_DAILY_LIMIT = envLimit(
  "EMAIL_DOOR_GLOBAL_DAILY_LIMIT",
  1_000,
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
  backend: "firestore" | "open" | "redis";
  limit: number;
  window: Duration;
  windowSeconds: number;
}

const CLASS_CONFIG: Record<RateLimitClass, ClassConfig> = {
  "api.read": {
    backend: "open",
    limit: 120,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.organization-invite": {
    backend: "firestore",
    limit: 10,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.project-invite": {
    backend: "firestore",
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.write": {
    backend: "redis",
    limit: 30,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.agent": {
    backend: "firestore",
    limit: 10,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.oauth-callback": {
    backend: "redis",
    limit: 5,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.vouch-read-public": {
    backend: "open",
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.vouch-public": {
    backend: "firestore",
    limit: 5,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.vouch-take-back": {
    backend: "open",
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.exchange-link-read": {
    backend: "open",
    limit: 120,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.exchange-link-move": {
    backend: "firestore",
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.handle-check-public": {
    backend: "open",
    limit: 90,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.artifact-parse": {
    backend: "redis",
    limit: 60,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.artifact-extract": {
    backend: "firestore",
    limit: 10,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.map-search-public": {
    backend: "firestore",
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.map-search-ai-day": {
    backend: "firestore",
    limit: PUBLIC_SEARCH_AI_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  // Sized for a shared campus NAT: a roomful of people registering from one IP
  // should not be throttled, while a scripted flood still hits the ceiling.
  // App-level email deduplication keeps repeats from polluting the list.
  "api.cohort-interest-public": {
    backend: "firestore",
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.early-access-public": {
    backend: "firestore",
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.build-season-public": {
    backend: "firestore",
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  // A room posting from one makerspace network shares an IP.
  "api.shipped-public": {
    backend: "firestore",
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  // Reports are rare; a shared office IP flagging a few listings stays under it.
  "api.job-report-public": {
    backend: "firestore",
    limit: 20,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.project-check-public": {
    backend: "redis",
    limit: 30,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.email-door-public": {
    backend: "firestore",
    limit: 10,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.email-door-address": {
    backend: "firestore",
    limit: 5,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.cli-exchange": {
    backend: "firestore",
    limit: 10,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.webhook-inbound": {
    backend: "firestore",
    limit: 60,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.admin": {
    backend: "redis",
    limit: 60,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.map-search-ai-global-day": {
    backend: "firestore",
    limit: PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.project-field-global-day": {
    backend: "firestore",
    limit: PROJECT_FIELD_GLOBAL_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.shipped-global-week": {
    backend: "redis",
    limit: SHIP_LOG_GLOBAL_WEEKLY_LIMIT,
    window: "604800 s",
    windowSeconds: 604800,
  },
  "api.shipped-feedback-global-week": {
    backend: "redis",
    limit: SHIP_FEEDBACK_GLOBAL_WEEKLY_LIMIT,
    window: "604800 s",
    windowSeconds: 604800,
  },
  "api.email-door-global-day": {
    backend: "firestore",
    limit: EMAIL_DOOR_GLOBAL_DAILY_LIMIT,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.vouch-issue": {
    backend: "redis",
    limit: 20,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.cohort-create": {
    backend: "redis",
    limit: 10,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.offering-click": {
    backend: "redis",
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.event-lineup-public": {
    backend: "redis",
    limit: 300,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.event-host-request": {
    backend: "firestore",
    limit: 5,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.waitlist-code": {
    backend: "firestore",
    limit: 10,
    window: "3600 s",
    windowSeconds: 3600,
  },
  "api.mcp-ip": {
    backend: "redis",
    limit: MCP_IP_RATE_LIMIT_PER_MINUTE,
    window: "60 s",
    windowSeconds: 60,
  },
  "api.outbound-click-listing": {
    backend: "firestore",
    limit: 1,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.outbound-click-visitor-day": {
    backend: "firestore",
    limit: OUTBOUND_CLICKS_PER_VISITOR_DAY,
    window: "86400 s",
    windowSeconds: 86400,
  },
  "api.search-demand-public": {
    backend: "firestore",
    limit: 60,
    window: "3600 s",
    windowSeconds: 3600,
  },
};

/**
 * Email invitations, paid model calls, and public routes that create state
 * cannot become unlimited just because the distributed limiter is
 * unavailable. In production these always meter through Firestore.
 */

/** Redis-backed writes use a local fallback; plain reads retain the middleware budget. */

const warnedUnconfigured = new Set<RateLimitClass>();

/**
 * logger.warn is silent in production; a limiter outage must reach the logs,
 * so the fallback paths below call console.warn directly.
 */
const FALLBACK_WARNING = "[rate-limit]";

const memoryLimit = createMemoryLimiter();
function localFallback(
  cls: RateLimitClass,
  identifier: string,
  now = Date.now(),
): RateLimitOutcome {
  const cfg = CLASS_CONFIG[cls];
  const result = memoryLimit(
    `${cls}:${identifier}`,
    {
      limit: cfg.limit,
      windowMs: cfg.windowSeconds * 1000,
      eviction: "insertion",
    },
    now,
  );
  return {
    allowed: result.allowed,
    limit: result.limit,
    remaining: result.remaining,
    resetEpochMs: result.reset,
    retryAfterSeconds: result.allowed
      ? 0
      : Math.max(1, Math.ceil((result.reset - now) / 1000)),
  };
}

export function getLimiter(cls: RateLimitClass): Ratelimit | null {
  const cfg = CLASS_CONFIG[cls];
  return distributedLimiter({
    limit: cfg.limit,
    window: cfg.window,
    prefix: `bp::rl::${cls}`,
  });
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
  if (process.env.NODE_ENV === "production" && cfg.backend === "firestore") {
    try {
      const { checkFirestoreRateLimit } =
        await import("@/lib/http/firestoreRateLimit");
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
    if (cfg.backend !== "open") {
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
  return cfg.backend === "open"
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

/** Extract an IP identifier from a request, for public/unauthed endpoints. */
export function ipIdentifier(request: Request): string {
  const address = proxyAddress(request);
  return address === "anonymous" ? "ip:anonymous" : `ip:${ipBucket(address)}`;
}

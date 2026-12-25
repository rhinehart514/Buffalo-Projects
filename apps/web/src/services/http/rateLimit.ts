import { NextResponse } from "next/server";

import { createMemoryLimiter } from "./memoryLimit";

import { proxyAddress } from "@/lib/http/proxyAddress";
import { ipBucket } from "@/lib/ipBucket";
import { logger } from "@/utils/logger";

/** The identifier for classes that meter everyone together. */
export const GLOBAL_RATE_LIMIT_KEY = "global";

function envLimit(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

interface ClassConfig {
  /**
   * Where it counts. "firestore" is shared by every server and survives a
   * restart; "local" is this server's memory, so each running server has its
   * own budget; "open" is bounded by requestRateLimit.ts alone.
   */
  backend: "firestore" | "local" | "open";
  limit: number;
  windowSeconds: number;
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Every per-endpoint budget. A limit read from the environment names its default beside it. */
const RATE_LIMITS = {
  "api.read": { backend: "open", limit: 120, windowSeconds: MINUTE },
  "api.write": { backend: "local", limit: 30, windowSeconds: MINUTE },
  // The other side opens a link. Per IP.
  "api.exchange-link-read": {
    backend: "open",
    limit: 120,
    windowSeconds: HOUR,
  },
  // The other side answers or signs. Per IP.
  "api.exchange-link-move": {
    backend: "firestore",
    limit: 20,
    windowSeconds: HOUR,
  },
  "api.handle-check-public": {
    backend: "open",
    limit: 90,
    windowSeconds: MINUTE,
  },
  "api.map-search-public": {
    backend: "firestore",
    limit: 60,
    windowSeconds: HOUR,
  },
  // One Ask conversation can take several turns, so this protects the shared
  // interpreter without stopping normal exploration after one thread. Per IP.
  "api.map-search-ai-day": {
    backend: "firestore",
    limit: 100,
    windowSeconds: DAY,
  },
  // Sized for a shared campus NAT: a roomful of people registering from one IP
  // should not be throttled, while a scripted flood still hits the ceiling.
  // App-level email deduplication keeps repeats from polluting the list.
  "api.cohort-interest-public": {
    backend: "firestore",
    limit: 60,
    windowSeconds: HOUR,
  },
  // Reports are rare; a shared office IP flagging a few listings stays under it.
  "api.job-report-public": {
    backend: "firestore",
    limit: 20,
    windowSeconds: HOUR,
  },
  // A buyer sends an order without an account. Per IP: a table of friends on
  // one phone's connection stays under it.
  "api.order-public": {
    backend: "firestore",
    limit: 20,
    windowSeconds: HOUR,
  },
  // Pages agents share for review. Hosted agents call from few addresses, so
  // this can't be much lower without turning away everyone on one of them.
  "api.find-share-public": {
    backend: "firestore",
    limit: 10,
    windowSeconds: HOUR,
  },
  // The same, all callers: a person reviews each one. GLOBAL_RATE_LIMIT_KEY.
  "api.find-share-global-day": {
    backend: "firestore",
    limit: envLimit("FINDS_GLOBAL_DAILY_LIMIT", 100),
    windowSeconds: DAY,
  },
  // Each paste may open one page elsewhere. Per IP.
  "api.employer-read-public": {
    backend: "local",
    limit: 60,
    windowSeconds: HOUR,
  },
  // Asked again as a name or title is typed. Per IP.
  "api.employer-context-public": {
    backend: "local",
    limit: 300,
    windowSeconds: HOUR,
  },
  // Each check or repository reading reads a few pages elsewhere. Per IP.
  "api.project-check-public": {
    backend: "local",
    limit: 60,
    windowSeconds: HOUR,
  },
  // One finished list search each, added to a daily count. Per IP.
  "api.search-miss-public": {
    backend: "local",
    limit: 60,
    windowSeconds: HOUR,
  },
  // Each lookup may ask the city or the state several questions. Per IP.
  "api.public-records": { backend: "local", limit: 30, windowSeconds: MINUTE },
  // Each paste reads a service's pages (or GitHub) for the person; a busy
  // afternoon of adding a dozen projects stays well under it.
  "api.project-paste": { backend: "firestore", limit: 30, windowSeconds: HOUR },
  // Sign-in links to unproven addresses. Per IP, then per address.
  "api.email-door-public": {
    backend: "firestore",
    limit: 10,
    windowSeconds: HOUR,
  },
  "api.email-door-address": {
    backend: "firestore",
    limit: 5,
    windowSeconds: HOUR,
  },
  // One-time browser-to-CLI exchange. Per IP.
  "api.cli-exchange": {
    backend: "firestore",
    limit: 10,
    windowSeconds: MINUTE,
  },
  "api.webhook-inbound": {
    backend: "firestore",
    limit: 60,
    windowSeconds: MINUTE,
  },
  // Paid Ask interpretations, all visitors. Call with GLOBAL_RATE_LIMIT_KEY.
  "api.map-search-ai-global-day": {
    backend: "firestore",
    limit: envLimit("PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT", 2_000),
    windowSeconds: DAY,
  },
  // Sign-in link emails go to unproven addresses, all visitors together; the
  // sender's reputation is the budget. Call with GLOBAL_RATE_LIMIT_KEY.
  "api.email-door-global-day": {
    backend: "firestore",
    limit: envLimit("EMAIL_DOOR_GLOBAL_DAILY_LIMIT", 1_000),
    windowSeconds: DAY,
  },
  "api.offering-click": { backend: "local", limit: 60, windowSeconds: HOUR },
  // People asking to host an event. Per account.
  "api.event-host-request": {
    backend: "firestore",
    limit: 5,
    windowSeconds: DAY,
  },
  // Shared egress: ChatGPT and Claude connectors reach us from few IPs. Counted
  // before any key lookup.
  "api.mcp-ip": {
    backend: "local",
    limit: envLimit("MCP_IP_RATE_LIMIT_PER_MINUTE", 120),
    windowSeconds: MINUTE,
  },
  // Measurement admission, here and below: whether a request is counted, never
  // whether it is served. Per IP, listing and link.
  "api.outbound-click-listing": {
    backend: "firestore",
    limit: 1,
    windowSeconds: DAY,
  },
  // Organic traffic is about 15–25 clicks a day site-wide; one person comparing
  // listings stays well under this, while a sweep through hundreds of listings
  // stops counting. Per IP.
  "api.outbound-click-visitor-day": {
    backend: "firestore",
    limit: envLimit("OUTBOUND_CLICKS_PER_VISITOR_DAY", 20),
    windowSeconds: DAY,
  },
  // One per connection per Buffalo day: a new visitor.
  "census.visitor-day": { backend: "firestore", limit: 1, windowSeconds: DAY },
  // A few browsers in one home; past this, someone is clearing storage to inflate it.
  "census.visitor-week": { backend: "firestore", limit: 3, windowSeconds: DAY },
  // A person reads a few dozen pages a day; past this a connection is a script.
  "census.visitor-day-views": {
    backend: "firestore",
    limit: 300,
    windowSeconds: DAY,
  },
} satisfies Record<string, ClassConfig>;

export type RateLimitClass = keyof typeof RATE_LIMITS;

const memoryLimit = createMemoryLimiter();
function checkLocalLimit(
  cls: RateLimitClass,
  identifier: string,
  now = Date.now(),
): RateLimitOutcome {
  const cfg: ClassConfig = RATE_LIMITS[cls];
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
 * Check the limiter for a class + identifier. Development counts "firestore"
 * classes in memory; a failed production transaction fails closed.
 */
export async function checkRateLimit(
  cls: RateLimitClass,
  identifier: string,
): Promise<RateLimitOutcome> {
  const cfg: ClassConfig = RATE_LIMITS[cls];
  if (process.env.NODE_ENV === "production" && cfg.backend === "firestore") {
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
  return cfg.backend === "open"
    ? openOutcome(cfg)
    : checkLocalLimit(cls, identifier);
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

import { NextResponse } from "next/server";

import { createMemoryLimiter } from "./memoryLimit";
import { proxyAddress } from "./proxyAddress";

import { ipBucket } from "@/lib/ipBucket";
import { PUBLIC_SEARCH_AI_DAILY_LIMIT } from "@/lib/publicSearchPolicy";
import { logger } from "@/utils/logger";

/**
 * Per-endpoint budgets complement the middleware limiter in requestRateLimit.ts.
 * Each class says where it counts. "firestore" is shared by every server and
 * survives a restart; "local" is this server's memory, so each running server
 * has its own budget; "open" is bounded by the middleware limiter alone.
 */

export type RateLimitClass =
  | "api.read" //   GET       → 120/min per uid
  | "api.organization-invite" // 10/hour per owner + organization
  | "api.write" //  POST/PATCH/PUT/DELETE → 30/min per uid
  | "api.agent" //  agent invocations     → 10/min per uid
  | "api.oauth-callback" // 5/hour per uid
  | "api.exchange-link-read" // 120/hour per IP (the other side opens a link)
  | "api.exchange-link-move" //  20/hour per IP (the other side answers or signs)
  | "api.handle-check-public" // 90/min per IP
  | "api.map-search-public" // 60/hour per IP (AI interpretation)
  | "api.map-search-ai-day" // 5/day per IP AI budget
  | "api.cohort-interest-public" // 60/hour per IP (public cohort interest)
  | "api.shipped-public" // 60/hour per IP (ship log posts)
  | "api.job-report-public" // 20/hour per IP (wrong-listing reports)
  | "api.employer-read-public" // 60/hour per IP (each paste may open one page elsewhere)
  | "api.employer-context-public" // 300/hour per IP (asked again as a name or title is typed)
  | "api.project-check-public" // 60/hour per IP (each check or repository reading reads a few pages elsewhere)
  | "api.project-paste" // 30/hour per uid (each paste or attach reads a few pages elsewhere)
  | "api.email-door-public" // 10/hour per IP (sign-in links to unproven addresses)
  | "api.email-door-address" // 5/hour per address
  | "api.cli-exchange" // 10/min per IP (one-time browser-to-CLI exchange)
  | "api.webhook-inbound" // 60/min per IP (inbound work writes)
  | "api.admin" //         60/min per uid
  // Global (constant-key) budgets. Call with GLOBAL_RATE_LIMIT_KEY.
  | "api.map-search-ai-global-day" // paid Ask interpretations, all visitors
  | "api.shipped-global-week" // ship log posts, all visitors
  | "api.shipped-feedback-global-week" // ship log replies, all visitors
  | "api.email-door-global-day" // sign-in link emails, all visitors
  | "api.cohort-create" // 10/day per subject
  | "api.offering-click" // 60/hour per IP
  | "api.event-host-request" // 5/day per account (people asking to host an event)
  | "api.mcp-ip" // 120/min per IP, before any key lookup
  // Measurement admission: whether a request is counted, never whether it is served.
  | "api.outbound-click-listing" // 1/day per IP + listing + link
  | "api.outbound-click-visitor-day" // counted outbound clicks per IP per day
  | "census.visitor-day" // 1 per connection per Buffalo day: a new visitor
  | "census.visitor-day-views" // counted page views per connection per day
  | "census.visitor-week"; // weekly returns counted per connection per day

/** The identifier for classes that meter everyone together. */
export const GLOBAL_RATE_LIMIT_KEY = "global";

function envLimit(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Conservative defaults; raise them in the environment once real traffic and
 * Jev spend are measured.
 */
export const PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT = envLimit(
  "PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT",
  2_000,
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
  backend: "firestore" | "local" | "open";
  limit: number;
  windowSeconds: number;
}

const CLASS_CONFIG: Record<RateLimitClass, ClassConfig> = {
  "api.read": {
    backend: "open",
    limit: 120,
    windowSeconds: 60,
  },
  "api.organization-invite": {
    backend: "firestore",
    limit: 10,
    windowSeconds: 3600,
  },
  "api.write": {
    backend: "local",
    limit: 30,
    windowSeconds: 60,
  },
  "api.agent": {
    backend: "firestore",
    limit: 10,
    windowSeconds: 60,
  },
  "api.oauth-callback": {
    backend: "local",
    limit: 5,
    windowSeconds: 3600,
  },
  "api.exchange-link-read": {
    backend: "open",
    limit: 120,
    windowSeconds: 3600,
  },
  "api.exchange-link-move": {
    backend: "firestore",
    limit: 20,
    windowSeconds: 3600,
  },
  "api.handle-check-public": {
    backend: "open",
    limit: 90,
    windowSeconds: 60,
  },
  "api.map-search-public": {
    backend: "firestore",
    limit: 60,
    windowSeconds: 3600,
  },
  "api.map-search-ai-day": {
    backend: "firestore",
    limit: PUBLIC_SEARCH_AI_DAILY_LIMIT,
    windowSeconds: 86400,
  },
  // Sized for a shared campus NAT: a roomful of people registering from one IP
  // should not be throttled, while a scripted flood still hits the ceiling.
  // App-level email deduplication keeps repeats from polluting the list.
  "api.cohort-interest-public": {
    backend: "firestore",
    limit: 60,
    windowSeconds: 3600,
  },
  // A room posting from one makerspace network shares an IP.
  "api.shipped-public": {
    backend: "firestore",
    limit: 60,
    windowSeconds: 3600,
  },
  // Reports are rare; a shared office IP flagging a few listings stays under it.
  "api.job-report-public": {
    backend: "firestore",
    limit: 20,
    windowSeconds: 3600,
  },
  "api.employer-read-public": {
    backend: "local",
    limit: 60,
    windowSeconds: 3600,
  },
  "api.employer-context-public": {
    backend: "local",
    limit: 300,
    windowSeconds: 3600,
  },
  "api.project-check-public": {
    backend: "local",
    limit: 60,
    windowSeconds: 3600,
  },
  // Each paste reads a service's pages (or GitHub) for the person; a busy
  // afternoon of adding a dozen projects stays well under it.
  "api.project-paste": {
    backend: "firestore",
    limit: 30,
    windowSeconds: 3600,
  },
  "api.email-door-public": {
    backend: "firestore",
    limit: 10,
    windowSeconds: 3600,
  },
  "api.email-door-address": {
    backend: "firestore",
    limit: 5,
    windowSeconds: 3600,
  },
  "api.cli-exchange": {
    backend: "firestore",
    limit: 10,
    windowSeconds: 60,
  },
  "api.webhook-inbound": {
    backend: "firestore",
    limit: 60,
    windowSeconds: 60,
  },
  "api.admin": {
    backend: "local",
    limit: 60,
    windowSeconds: 60,
  },
  "api.map-search-ai-global-day": {
    backend: "firestore",
    limit: PUBLIC_SEARCH_AI_GLOBAL_DAILY_LIMIT,
    windowSeconds: 86400,
  },
  "api.shipped-global-week": {
    backend: "local",
    limit: SHIP_LOG_GLOBAL_WEEKLY_LIMIT,
    windowSeconds: 604800,
  },
  "api.shipped-feedback-global-week": {
    backend: "local",
    limit: SHIP_FEEDBACK_GLOBAL_WEEKLY_LIMIT,
    windowSeconds: 604800,
  },
  "api.email-door-global-day": {
    backend: "firestore",
    limit: EMAIL_DOOR_GLOBAL_DAILY_LIMIT,
    windowSeconds: 86400,
  },
  "api.cohort-create": {
    backend: "local",
    limit: 10,
    windowSeconds: 86400,
  },
  "api.offering-click": {
    backend: "local",
    limit: 60,
    windowSeconds: 3600,
  },
  "api.event-host-request": {
    backend: "firestore",
    limit: 5,
    windowSeconds: 86400,
  },
  "api.mcp-ip": {
    backend: "local",
    limit: MCP_IP_RATE_LIMIT_PER_MINUTE,
    windowSeconds: 60,
  },
  "api.outbound-click-listing": {
    backend: "firestore",
    limit: 1,
    windowSeconds: 86400,
  },
  "api.outbound-click-visitor-day": {
    backend: "firestore",
    limit: OUTBOUND_CLICKS_PER_VISITOR_DAY,
    windowSeconds: 86400,
  },
  "census.visitor-day": {
    backend: "firestore",
    limit: 1,
    windowSeconds: 86400,
  },
  // A few browsers in one home; past this, someone is clearing storage to inflate it.
  "census.visitor-week": {
    backend: "firestore",
    limit: 3,
    windowSeconds: 86400,
  },
  // A person reads a few dozen pages a day; past this a connection is a script.
  "census.visitor-day-views": {
    backend: "firestore",
    limit: 300,
    windowSeconds: 86400,
  },
};

/**
 * Email invitations, paid model calls, and public routes that create state
 * need one budget across servers. In production they always meter through
 * Firestore, and are refused when it can't be reached.
 */
const memoryLimit = createMemoryLimiter();
function checkLocalLimit(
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

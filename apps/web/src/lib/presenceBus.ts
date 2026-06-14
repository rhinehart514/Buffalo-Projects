// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PRESENCE BUS — the cross-instance event hop for agent-write presence.
//
// WHAT: when a builder's record receives an *agent-sourced* write, we publish
// a tiny presence event keyed to that builder. Their open web session listens
// over SSE (`/api/builder/presence`) and lights up the touched project card.
//
// TRANSPORT CHOICE — Upstash Redis (REST) as a short-lived per-builder queue.
//   Vercel serverless has NO in-process cross-instance bus: the route that
//   handles the agent's `POST` and the route holding the user's open SSE
//   stream run in different lambdas, so an in-memory EventEmitter can't bridge
//   them. Upstash is already provisioned (rate limiting) and its REST client
//   works from serverless with no persistent socket.
//
//   Upstash's REST API has no server-push (no blocking SUBSCRIBE over REST), so
//   we DON'T use Redis pub/sub. Instead each builder gets a capped, expiring
//   LIST: `publishAgentWrite` LPUSHes an event; the SSE route SHORT-POLLS that
//   list (~2s) and drains new events to the browser. This is the pragmatic
//   serverless-safe pattern — a tiny mailbox, not a socket.
//
// HONEST LIMITS (do not paper over these):
//   - Presence is LIVE ONLY WHILE THE USER'S AGENT RUNS. Nothing here invents
//     activity: an event exists iff a real agent write happened. No heartbeat,
//     no synthetic "still working" ping.
//   - Delivery latency ≈ the SSE poll interval (a couple seconds), not instant.
//   - Events EXPIRE (`PRESENCE_TTL_SECONDS`) and the list is capped, so this is
//     "did the agent just write" presence, never durable history (the work-log
//     is the durable record). If the user has no tab open, the event simply
//     ages out — that is correct, not a bug.
//   - If Upstash is unconfigured (local dev without creds), publish/consume are
//     safe no-ops: presence silently degrades to "off", the write still lands.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { Redis } from "@upstash/redis";

import { getRateLimitConfig } from "@/utils/env";
import { logger } from "@/utils/logger";

/** Shape pushed onto the bus when an agent really writes to the record. */
export interface AgentWriteEvent {
  /** The project the write landed on (the card to flash). May be absent for an
   *  unlinked entry — the UI then shows the recognition line without a flash. */
  projectId?: string;
  /** The new entry's id + title, for the staggered-in row + provenance glyph. */
  entryId: string;
  title: string;
  /** Which integration wrote it: "agent" | "mcp" | "cli". Drives copy only. */
  source: string;
  /** Epoch ms the write landed. Used for ordering + relative time. */
  at: number;
}

// Keep the mailbox tiny: it's "what did the agent just do", not history.
const PRESENCE_TTL_SECONDS = 120;
const PRESENCE_MAX_EVENTS = 20;

function keyFor(builderId: string): string {
  return `bp::presence::${builderId}`;
}

// The minimal slice of the Upstash client this module uses. Declared locally
// because under `moduleResolution: bundler` the chunked `@upstash/redis` type
// re-export doesn't surface every list command on `Redis` directly; this keeps
// the calls fully typed against exactly what we use.
interface PresenceRedis {
  lpush: (key: string, ...elements: string[]) => Promise<number>;
  ltrim: (key: string, start: number, stop: number) => Promise<string>;
  expire: (key: string, seconds: number) => Promise<number>;
  lrange: (key: string, start: number, stop: number) => Promise<unknown[]>;
}

let cachedRedis: PresenceRedis | null | undefined;
function getRedis(): PresenceRedis | null {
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
  }) as unknown as PresenceRedis;
  return cachedRedis;
}

/**
 * Publish a real agent write to the builder's presence mailbox.
 *
 * Call this ONLY on a genuinely new agent-sourced write (see the guard in
 * `workEntryService.publishAgentWriteIfApplicable`). Never fires for human
 * "manual" edits, and never on an idempotent no-op. Self-catches: presence is
 * a nice-to-have layered on top of the write, never allowed to fail the write.
 */
export async function publishAgentWrite(
  builderId: string,
  event: AgentWriteEvent,
): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    return; // Unconfigured → presence is honestly off, write still succeeds.
  }
  try {
    const key = keyFor(builderId);
    // LPUSH newest-first, trim to a small cap, and let the whole mailbox expire
    // so a closed-tab user's events age out instead of piling up. Best-effort
    // (not a transaction) — a dropped trim/expire just self-corrects next write.
    await redis.lpush(key, JSON.stringify(event));
    await redis.ltrim(key, 0, PRESENCE_MAX_EVENTS - 1);
    await redis.expire(key, PRESENCE_TTL_SECONDS);
  } catch (err) {
    logger.error("presenceBus.publishAgentWrite failed", err);
  }
}

/**
 * Drain events newer than `sinceMs` for the SSE route. Returns oldest-first so
 * the browser can replay them in order. Read-only; does not delete (events age
 * out via TTL), so a brief reconnect won't drop a just-published event.
 */
export async function readAgentWritesSince(
  builderId: string,
  sinceMs: number,
): Promise<AgentWriteEvent[]> {
  const redis = getRedis();
  if (!redis) {
    return [];
  }
  try {
    const raw = await redis.lrange(
      keyFor(builderId),
      0,
      PRESENCE_MAX_EVENTS - 1,
    );
    const events: AgentWriteEvent[] = [];
    for (const item of raw) {
      const parsed = parseEvent(item);
      if (parsed && parsed.at > sinceMs) {
        events.push(parsed);
      }
    }
    // lrange returns newest-first (LPUSH order); replay oldest-first.
    return events.sort((a, b) => a.at - b.at);
  } catch (err) {
    logger.error("presenceBus.readAgentWritesSince failed", err);
    return [];
  }
}

/** Whether the bus is wired at all — lets the SSE route close honestly when off. */
export function presenceBusEnabled(): boolean {
  return getRedis() !== null;
}

// Upstash's REST client may auto-deserialize JSON; tolerate string or object.
function parseEvent(item: unknown): AgentWriteEvent | null {
  try {
    const obj =
      typeof item === "string"
        ? (JSON.parse(item) as Record<string, unknown>)
        : (item as Record<string, unknown>);
    if (
      !obj ||
      typeof obj["entryId"] !== "string" ||
      typeof obj["title"] !== "string" ||
      typeof obj["at"] !== "number"
    ) {
      return null;
    }
    return {
      projectId:
        typeof obj["projectId"] === "string" ? obj["projectId"] : undefined,
      entryId: obj["entryId"],
      title: obj["title"],
      source: typeof obj["source"] === "string" ? obj["source"] : "agent",
      at: obj["at"],
    };
  } catch {
    return null;
  }
}

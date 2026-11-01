/**
 * Shared outage handling for the Upstash Redis rate limiters.
 *
 * @upstash/redis retries a failed request five times by default, backing off
 * `exp(n) * 50` ms. When the database host stops resolving, every limited
 * request then waits about 4.3 s before it reaches its fallback budget. That
 * delay lands on /mcp and on Builder writes, so request paths use a single
 * quick retry and, after a failure, skip Redis for a short cooldown.
 */

/** Retry policy for Redis clients that sit on a request path. */
export const UPSTASH_REQUEST_RETRY = {
  retries: 1,
  backoff: () => 50,
} as const;

/** How long a failure keeps request paths away from Redis. */
export const REDIS_OUTAGE_COOLDOWN_MS = 30_000;

let unavailableUntil = 0;

/** True while a recent failure says Redis should not be contacted. */
export function isRedisCoolingDown(now = Date.now()): boolean {
  return now < unavailableUntil;
}

/** Logged once each time a cooldown starts, with the error that caused it. */
export const REDIS_OUTAGE_WARNING = `[rate-limit] Upstash Redis unreachable; using fallback budgets for ${REDIS_OUTAGE_COOLDOWN_MS / 1000}s`;

/**
 * Start (or extend) the cooldown. Returns true when this failure starts a new
 * cooldown, so the caller logs the outage once per cooldown instead of on
 * every request. logger.warn is silent in production, so callers write
 * REDIS_OUTAGE_WARNING to console.warn directly.
 */
export function recordRedisFailure(now = Date.now()): boolean {
  const alreadyCooling = isRedisCoolingDown(now);
  unavailableUntil = now + REDIS_OUTAGE_COOLDOWN_MS;
  return !alreadyCooling;
}

/** A successful Redis call ends any cooldown. */
export function recordRedisSuccess(): void {
  unavailableUntil = 0;
}

/** Test hook: forget any recorded outage. */
export function resetRedisOutageForTests(): void {
  unavailableUntil = 0;
}

import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { UPSTASH_REQUEST_RETRY } from "./redisOutage";

import { getRateLimitConfig } from "@/services/rateLimitConfig";

let connection: { url: string; token: string; redis: Redis } | undefined;
const limiters = new Map<string, Ratelimit>();

/** Configuration is read lazily; a missing or failed initialization is never cached forever. */
export function distributedLimiter(policy: {
  limit: number;
  window: Duration;
  prefix: string;
}): Ratelimit | null {
  const config = getRateLimitConfig();
  if (!config.enabled || !config.redisUrl || !config.redisToken) {
    return null;
  }
  if (
    !connection ||
    connection.url !== config.redisUrl ||
    connection.token !== config.redisToken
  ) {
    connection = {
      url: config.redisUrl,
      token: config.redisToken,
      redis: new Redis({
        url: config.redisUrl,
        token: config.redisToken,
        retry: UPSTASH_REQUEST_RETRY,
      }),
    };
    limiters.clear();
  }
  const key = `${policy.prefix}:${policy.limit}:${policy.window}`;
  const existing = limiters.get(key);
  if (existing) {
    return existing;
  }
  const limiter = new Ratelimit({
    redis: connection.redis,
    limiter: Ratelimit.slidingWindow(policy.limit, policy.window),
    analytics: true,
    prefix: policy.prefix,
  });
  limiters.set(key, limiter);
  return limiter;
}

import { afterEach, describe, expect, it } from "vitest";

import {
  isRedisCoolingDown,
  recordRedisFailure,
  recordRedisSuccess,
  REDIS_OUTAGE_COOLDOWN_MS,
  resetRedisOutageForTests,
  UPSTASH_REQUEST_RETRY,
} from "@/lib/http/redisOutage";

describe("redisOutage", () => {
  afterEach(() => {
    resetRedisOutageForTests();
  });

  it("keeps request paths to one quick retry", () => {
    expect(UPSTASH_REQUEST_RETRY.retries).toBe(1);
    expect(UPSTASH_REQUEST_RETRY.backoff()).toBeLessThanOrEqual(100);
  });

  it("reports only the failure that starts a cooldown", () => {
    const now = 1_000_000;
    expect(recordRedisFailure(now)).toBe(true);
    expect(recordRedisFailure(now + 1_000)).toBe(false);
    expect(isRedisCoolingDown(now + 1_000)).toBe(true);
  });

  it("ends the cooldown after its window or on a success", () => {
    const now = 2_000_000;
    recordRedisFailure(now);
    expect(isRedisCoolingDown(now + REDIS_OUTAGE_COOLDOWN_MS + 1)).toBe(false);
    expect(recordRedisFailure(now + REDIS_OUTAGE_COOLDOWN_MS + 1)).toBe(true);

    recordRedisSuccess();
    expect(isRedisCoolingDown(now + REDIS_OUTAGE_COOLDOWN_MS + 2)).toBe(false);
  });
});

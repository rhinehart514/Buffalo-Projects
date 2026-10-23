vi.mock("../firestoreRateLimit", () => ({
  checkFirestoreRateLimit: vi.fn(async () => {
    throw new Error("Firestore unavailable");
  }),
}));

import { beforeEach, describe, expect, it, vi } from "vitest";

const { loggerWarn, remoteLimit } = vi.hoisted(() => ({
  loggerWarn: vi.fn(),
  remoteLimit: vi.fn(async () => {
    throw new Error("Upstash unavailable");
  }),
}));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class MockRatelimit {
    static slidingWindow() {
      return {};
    }

    limit = remoteLimit;
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class MockRedis {},
}));

vi.mock("@/utils/env", () => ({
  getRateLimitConfig: () => ({
    enabled: true,
    redisUrl: "https://redis.example",
    redisToken: "redis-token",
  }),
}));

vi.mock("@/utils/logger", () => ({
  logger: { warn: loggerWarn, error: loggerWarn, info: vi.fn() },
}));

import { checkRateLimit } from "../rateLimit";
import { checkFirestoreRateLimit } from "../firestoreRateLimit";

const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

describe("checkRateLimit during a distributed limiter outage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the shared Firestore budget without contacting dead Redis in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(checkFirestoreRateLimit).mockResolvedValueOnce({
      allowed: true,
      limit: 60,
      remaining: 59,
      resetEpochMs: 100_000,
      retryAfterSeconds: 0,
    });
    await expect(
      checkRateLimit("api.cohort-interest-public", "ip:signup"),
    ).resolves.toMatchObject({ allowed: true, remaining: 59 });
    expect(checkFirestoreRateLimit).toHaveBeenCalledWith(
      "api.cohort-interest-public",
      "ip:signup",
      60,
      3600,
    );
    expect(remoteLimit).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it.each(["api.artifact-extract", "api.webhook-inbound"] as const)(
    "fails closed for %s in production instead of multiplying a public budget per instance",
    async (rateLimitClass) => {
      vi.stubEnv("NODE_ENV", "production");

      await expect(
        checkRateLimit(
          rateLimitClass,
          `ip:production-outage:${rateLimitClass}`,
        ),
      ).resolves.toMatchObject({
        allowed: false,
        remaining: 0,
        unavailable: true,
      });

      vi.unstubAllEnvs();
    },
  );

  it("uses a bounded local budget instead of allowing an unlimited paid workload", async () => {
    const identifier = "ip:outage-budget";

    for (let request = 0; request < 10; request += 1) {
      await expect(
        checkRateLimit("api.artifact-extract", identifier),
      ).resolves.toMatchObject({ allowed: true, limit: 10 });
    }
    await expect(
      checkRateLimit("api.artifact-extract", identifier),
    ).resolves.toMatchObject({ allowed: false, remaining: 0 });
    expect(remoteLimit).toHaveBeenCalledTimes(11);
    expect(consoleWarn).toHaveBeenCalled();
  });

  it.each(["api.write", "api.admin", "api.oauth-callback"] as const)(
    "bounds %s with the local budget instead of allowing it",
    async (rateLimitClass) => {
      const identifier = `uid:outage:${rateLimitClass}`;
      let allowed = 0;
      for (let request = 0; request < 100; request += 1) {
        if ((await checkRateLimit(rateLimitClass, identifier)).allowed) {
          allowed += 1;
        }
      }
      expect(allowed).toBeGreaterThan(0);
      expect(allowed).toBeLessThan(100);
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.stringContaining(
          `${rateLimitClass} errored; using local budget`,
        ),
        expect.anything(),
      );
    },
  );

  it("still allows plain reads during an outage", async () => {
    for (let request = 0; request < 200; request += 1) {
      await expect(
        checkRateLimit("api.read", "uid:outage-read"),
      ).resolves.toMatchObject({ allowed: true });
    }
  });

  it("meters agent model calls through Firestore in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(checkFirestoreRateLimit).mockResolvedValueOnce({
      allowed: false,
      limit: 10,
      remaining: 0,
      resetEpochMs: 100_000,
      retryAfterSeconds: 30,
    });
    await expect(checkRateLimit("api.agent", "org:one")).resolves.toMatchObject(
      { allowed: false },
    );
    expect(checkFirestoreRateLimit).toHaveBeenCalledWith(
      "api.agent",
      "org:one",
      10,
      60,
    );
    expect(remoteLimit).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});

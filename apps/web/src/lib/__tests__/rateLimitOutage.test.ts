vi.mock("@/lib/http/firestoreRateLimit", () => ({
  checkFirestoreRateLimit: vi.fn(async () => {
    throw new Error("Firestore unavailable");
  }),
}));

import { beforeEach, describe, expect, it, vi } from "vitest";

const { loggerWarn } = vi.hoisted(() => ({ loggerWarn: vi.fn() }));

vi.mock("@/utils/logger", () => ({
  logger: { warn: loggerWarn, error: loggerWarn, info: vi.fn() },
}));

import { checkRateLimit } from "@/lib/http/rateLimit";
import { checkFirestoreRateLimit } from "@/lib/http/firestoreRateLimit";

describe("checkRateLimit with Firestore budgets in production", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the shared Firestore budget in production", async () => {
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
    vi.unstubAllEnvs();
  });

  it.each(["api.email-door-public", "api.webhook-inbound"] as const)(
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

  it("leaves plain reads to the middleware limiter", async () => {
    for (let request = 0; request < 200; request += 1) {
      await expect(
        checkRateLimit("api.read", "uid:open-read"),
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
    vi.unstubAllEnvs();
  });
});

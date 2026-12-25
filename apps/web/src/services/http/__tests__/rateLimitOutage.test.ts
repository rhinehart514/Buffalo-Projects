import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkRateLimit } from "@/services/http/rateLimit";
import {
  installAdminDb,
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { logger } from "@/utils/logger";

describe("checkRateLimit with Firestore budgets in production", () => {
  beforeEach(() => {
    installAdminNetworkFixture("person-1", "person@example.com");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_BASE64", "");
    vi.stubEnv("COHORT_INTEREST_ID_SECRET", "test-secret");
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    restoreAdminNetworkFixture();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("counts each person against one shared budget", async () => {
    await expect(
      checkRateLimit("api.cohort-interest-public", "ip:signup"),
    ).resolves.toMatchObject({ allowed: true, limit: 60, remaining: 59 });
    await expect(
      checkRateLimit("api.cohort-interest-public", "ip:signup"),
    ).resolves.toMatchObject({ allowed: true, remaining: 58 });
    await expect(
      checkRateLimit("api.cohort-interest-public", "ip:someone-else"),
    ).resolves.toMatchObject({ allowed: true, remaining: 59 });
  });

  it("refuses agent model calls once the shared budget is spent", async () => {
    for (let call = 0; call < 10; call += 1) {
      await checkRateLimit("api.cli-exchange", "org:one");
    }
    await expect(
      checkRateLimit("api.cli-exchange", "org:one"),
    ).resolves.toMatchObject({ allowed: false, remaining: 0 });
  });

  it.each(["api.email-door-public", "api.webhook-inbound"] as const)(
    "fails closed for %s when the shared count can't be read",
    async (rateLimitClass) => {
      installAdminDb({
        collection: () => {
          throw new Error("Firestore unavailable");
        },
      });
      await expect(
        checkRateLimit(rateLimitClass, "ip:outage"),
      ).resolves.toMatchObject({
        allowed: false,
        remaining: 0,
        unavailable: true,
      });
    },
  );

  it("leaves plain reads to the middleware limiter", async () => {
    for (let request = 0; request < 200; request += 1) {
      await expect(
        checkRateLimit("api.read", "uid:open-read"),
      ).resolves.toMatchObject({ allowed: true });
    }
  });
});

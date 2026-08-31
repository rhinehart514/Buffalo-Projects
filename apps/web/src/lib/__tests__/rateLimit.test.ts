import { beforeEach, describe, expect, it, vi } from "vitest";

const { rateLimitConfig } = vi.hoisted(() => ({
  rateLimitConfig: {
    enabled: false,
    redisUrl: "",
    redisToken: "",
    prefix: "bp::rl",
    limit: 60,
    windowMs: 60_000,
  },
}));

vi.mock("@/utils/env", () => ({
  getRateLimitConfig: () => rateLimitConfig,
}));

vi.mock("@/utils/logger", () => ({
  logger: { warn: vi.fn(), info: vi.fn() },
}));

import {
  checkRateLimit,
  enforce,
  getLimiter,
  ipIdentifier,
} from "../rateLimit";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getLimiter", () => {
  it("returns null when Upstash is unconfigured", () => {
    expect(getLimiter("api.read")).toBeNull();
    expect(getLimiter("api.write")).toBeNull();
  });

  it("caches the null result so we don't re-check env on every call", () => {
    getLimiter("api.agent");
    getLimiter("api.agent");
    getLimiter("api.agent");
    // No assertion needed — just exercising the cache hit branch.
    expect(getLimiter("api.agent")).toBeNull();
  });
});

describe("checkRateLimit (fail-open when Upstash absent)", () => {
  it("allows every request and reports the class limit", async () => {
    const out = await checkRateLimit("api.read", "uid-1");
    expect(out.allowed).toBe(true);
    expect(out.limit).toBe(120);
    expect(out.remaining).toBe(120);
    expect(out.retryAfterSeconds).toBe(0);
  });

  it("returns the right window per class", async () => {
    const oauth = await checkRateLimit("api.oauth-callback", "uid-1");
    // resetEpochMs should be ~1 hour ahead for oauth-callback
    const deltaMs = oauth.resetEpochMs - Date.now();
    expect(deltaMs).toBeGreaterThan(3500_000);
    expect(deltaMs).toBeLessThan(3700_000);
  });

  it("uses tighter limits for public database write surfaces", async () => {
    await expect(
      checkRateLimit("api.vouch-public", "ip:1.2.3.4"),
    ).resolves.toMatchObject({ allowed: true, limit: 5 });
    await expect(
      checkRateLimit("api.handle-check-public", "ip:1.2.3.4"),
    ).resolves.toMatchObject({ allowed: true, limit: 90 });
    await expect(
      checkRateLimit("api.map-search-public", "ip:1.2.3.4"),
    ).resolves.toMatchObject({ allowed: true, limit: 60 });
    await expect(
      checkRateLimit("api.map-search-ai-day", "ip:1.2.3.4"),
    ).resolves.toMatchObject({ allowed: true, limit: 100 });
  });

  it("bounds a costly public endpoint locally when Upstash is unavailable in development", async () => {
    const identifier = "ip:bounded-development";

    for (let request = 0; request < 10; request += 1) {
      await expect(
        checkRateLimit("api.extract-public", identifier),
      ).resolves.toMatchObject({ allowed: true, limit: 10 });
    }
    await expect(
      checkRateLimit("api.extract-public", identifier),
    ).resolves.toMatchObject({ allowed: false, limit: 10, remaining: 0 });
  });

  it("fails closed for costly public endpoints when distributed limiting is unconfigured in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      checkRateLimit("api.extract-public", "ip:production-unconfigured"),
    ).resolves.toMatchObject({
      allowed: false,
      remaining: 0,
      unavailable: true,
    });

    vi.unstubAllEnvs();
  });
});

describe("enforce", () => {
  it("returns null when the request is allowed", async () => {
    const res = await enforce("api.write", "uid-1");
    expect(res).toBeNull();
  });

  it("reports limiter unavailability separately from an exhausted quota", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const response = await enforce(
      "api.cohort-interest-public",
      "ip:production-unconfigured-response",
    );

    expect(response?.status).toBe(503);
    await expect(response?.json()).resolves.toMatchObject({
      code: "RATE_LIMIT_UNAVAILABLE",
    });
    vi.unstubAllEnvs();
  });
});

describe("ipIdentifier", () => {
  it("prefers x-forwarded-for's first entry", () => {
    const r = new Request("http://localhost/x", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(ipIdentifier(r)).toBe("ip:1.2.3.4");
  });

  it("falls back to x-real-ip", () => {
    const r = new Request("http://localhost/x", {
      headers: { "x-real-ip": "9.9.9.9" },
    });
    expect(ipIdentifier(r)).toBe("ip:9.9.9.9");
  });

  it("falls back to cf-connecting-ip", () => {
    const r = new Request("http://localhost/x", {
      headers: { "cf-connecting-ip": "7.7.7.7" },
    });
    expect(ipIdentifier(r)).toBe("ip:7.7.7.7");
  });

  it("returns ip:anonymous when no headers are present", () => {
    const r = new Request("http://localhost/x");
    expect(ipIdentifier(r)).toBe("ip:anonymous");
  });
});

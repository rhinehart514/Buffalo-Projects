import { beforeEach, describe, expect, it, vi } from "vitest";

// With no Upstash env configured, getRedis() returns null and getLimiter()
// returns null — enforce() is fail-open. That's the primary code path we
// cover here. Real Upstash behavior is integration-tested elsewhere.
vi.mock("@/utils/env", () => ({
  getRateLimitConfig: () => ({
    enabled: false,
    redisUrl: "",
    redisToken: "",
    prefix: "bp::rl",
    limit: 60,
    windowMs: 60_000,
  }),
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
      checkRateLimit("api.analytics-public-min", "ip:1.2.3.4"),
    ).resolves.toMatchObject({ allowed: true, limit: 60 });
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
      checkRateLimit("api.map-search-ai-day", "public-map-search"),
    ).resolves.toMatchObject({ allowed: true, limit: 2000 });
  });
});

describe("enforce", () => {
  it("returns null when the request is allowed", async () => {
    const res = await enforce("api.write", "uid-1");
    expect(res).toBeNull();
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

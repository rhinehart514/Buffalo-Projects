vi.mock("@/lib/http/firestoreRateLimit", () => ({
  checkFirestoreRateLimit: vi.fn(async () => {
    throw new Error("Firestore unavailable");
  }),
}));

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/services/rateLimitConfig", () => ({
  getRateLimitConfig: () => rateLimitConfig,
}));

vi.mock("@/utils/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
  checkRateLimit,
  enforce,
  getLimiter,
  GLOBAL_RATE_LIMIT_KEY,
  ipIdentifier,
} from "@/lib/http/rateLimit";

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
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

  it("bounds writes with a local budget instead of allowing them", async () => {
    for (let request = 0; request < 30; request += 1) {
      await expect(
        checkRateLimit("api.write", "uid:local-write"),
      ).resolves.toMatchObject({ allowed: true, limit: 30 });
    }
    await expect(
      checkRateLimit("api.write", "uid:local-write"),
    ).resolves.toMatchObject({ allowed: false, remaining: 0 });
  });

  it("meters global budgets under one key with conservative defaults", async () => {
    await expect(
      checkRateLimit("api.project-field-global-day", GLOBAL_RATE_LIMIT_KEY),
    ).resolves.toMatchObject({ allowed: true, limit: 200 });
    await expect(
      checkRateLimit("api.map-search-ai-global-day", GLOBAL_RATE_LIMIT_KEY),
    ).resolves.toMatchObject({ allowed: true, limit: 2_000 });
    await expect(
      checkRateLimit("api.mcp-ip", "ip:shared-egress"),
    ).resolves.toMatchObject({ allowed: true, limit: 120 });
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
        checkRateLimit("api.artifact-extract", identifier),
      ).resolves.toMatchObject({ allowed: true, limit: 10 });
    }
    await expect(
      checkRateLimit("api.artifact-extract", identifier),
    ).resolves.toMatchObject({ allowed: false, limit: 10, remaining: 0 });
  });

  it("bounds CLI authorization exchanges locally before a database lookup", async () => {
    const identifier = "ip:cli-exchange-development";

    for (let request = 0; request < 10; request += 1) {
      await expect(
        checkRateLimit("api.cli-exchange", identifier),
      ).resolves.toMatchObject({ allowed: true, limit: 10 });
    }

    await expect(
      checkRateLimit("api.cli-exchange", identifier),
    ).resolves.toMatchObject({
      allowed: false,
      limit: 10,
      remaining: 0,
      retryAfterSeconds: expect.any(Number),
    });
  });

  it("fails closed for costly public endpoints when distributed limiting is unconfigured in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      checkRateLimit("api.artifact-extract", "uid:production-unconfigured"),
    ).resolves.toMatchObject({
      allowed: false,
      remaining: 0,
      unavailable: true,
    });

    vi.unstubAllEnvs();
  });

  it("fails closed for CLI exchange when distributed limiting is unconfigured in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      checkRateLimit("api.cli-exchange", "ip:cli-exchange-production"),
    ).resolves.toMatchObject({
      allowed: false,
      remaining: 0,
      unavailable: true,
    });

    vi.unstubAllEnvs();
  });
});

describe("organization invitation rate limit", () => {
  it("allows ten attempts per owner and organization, then blocks without Upstash", async () => {
    for (let request = 0; request < 10; request += 1) {
      await expect(
        checkRateLimit("api.organization-invite", "owner:one:org:one"),
      ).resolves.toMatchObject({ allowed: true, limit: 10 });
    }
    await expect(
      checkRateLimit("api.organization-invite", "owner:one:org:one"),
    ).resolves.toMatchObject({ allowed: false, remaining: 0 });
    await expect(
      checkRateLimit("api.organization-invite", "owner:one:org:two"),
    ).resolves.toMatchObject({ allowed: true });
  });
  it("fails closed when the production invitation limiter is unavailable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(
      checkRateLimit("api.organization-invite", "owner:production:org:one"),
    ).resolves.toMatchObject({ allowed: false, unavailable: true });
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
      "uid:production-unconfigured-response",
    );

    expect(response?.status).toBe(503);
    await expect(response?.json()).resolves.toMatchObject({
      code: "RATE_LIMIT_UNAVAILABLE",
    });
    vi.unstubAllEnvs();
  });

  it("returns a retryable 429 response after the CLI exchange budget is exhausted", async () => {
    const identifier = "ip:cli-exchange-enforce";

    for (let request = 0; request < 10; request += 1) {
      await expect(enforce("api.cli-exchange", identifier)).resolves.toBeNull();
    }

    const response = await enforce("api.cli-exchange", identifier);

    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).toMatch(/^\d+$/);
    expect(response?.headers.get("x-ratelimit-limit")).toBe("10");
    await expect(response?.json()).resolves.toMatchObject({
      code: "RATE_LIMITED",
      retryAfter: expect.any(Number),
    });
  });
});

describe("ipIdentifier", () => {
  it("prefers Vercel's platform IP headers", () => {
    vi.stubEnv("VERCEL", "1");
    const r = new Request("http://localhost/x", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-vercel-forwarded-for": "203.0.113.20",
      },
    });
    expect(ipIdentifier(r)).toBe("ip:203.0.113.20");
  });

  it("uses Vercel's generic proxy headers when the platform header is absent", () => {
    vi.stubEnv("VERCEL", "1");
    const r = new Request("http://localhost/x", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(ipIdentifier(r)).toBe("ip:1.2.3.4");
  });

  it("uses Vercel's real IP fallback when its forwarded header is absent", () => {
    vi.stubEnv("VERCEL", "1");
    const r = new Request("http://localhost/x", {
      headers: { "x-real-ip": "9.9.9.9" },
    });
    expect(ipIdentifier(r)).toBe("ip:9.9.9.9");
  });

  it("uses Cloudflare's connecting IP with a trusted deployment signal", () => {
    vi.stubEnv("CF_PAGES", "1");
    const r = new Request("http://localhost/x", {
      headers: {
        "cf-connecting-ip": "7.7.7.7",
        "cf-ray": "abc123-BUF",
      },
    });
    expect(ipIdentifier(r)).toBe("ip:7.7.7.7");
  });

  it("ignores proxy headers on an unsupported deployment", () => {
    const r = new Request("http://localhost/x", {
      headers: {
        "cf-connecting-ip": "7.7.7.7",
        "cf-ray": "abc123-BUF",
        "x-client-ip": "1.2.3.4",
        "x-forwarded-for": "5.6.7.8",
        "x-real-ip": "9.9.9.9",
        "x-vercel-forwarded-for": "203.0.113.20",
      },
    });
    expect(ipIdentifier(r)).toBe("ip:anonymous");
  });

  it("ignores Cloudflare headers without its trusted deployment signal", () => {
    const r = new Request("http://localhost/x", {
      headers: {
        "cf-connecting-ip": "7.7.7.7",
        "cf-ray": "abc123-BUF",
      },
    });
    expect(ipIdentifier(r)).toBe("ip:anonymous");
  });

  it("buckets rotating IPv6 addresses by /64", () => {
    vi.stubEnv("VERCEL", "1");
    const first = new Request("http://localhost/x", {
      headers: { "x-vercel-forwarded-for": "2001:db8:1:2::a" },
    });
    const rotated = new Request("http://localhost/x", {
      headers: { "x-vercel-forwarded-for": "2001:db8:1:2:ffff:1:2:3" },
    });
    expect(ipIdentifier(first)).toBe("ip:2001:db8:1:2::/64");
    expect(ipIdentifier(rotated)).toBe(ipIdentifier(first));
  });

  it("returns ip:anonymous when no headers are present", () => {
    const r = new Request("http://localhost/x");
    expect(ipIdentifier(r)).toBe("ip:anonymous");
  });
});

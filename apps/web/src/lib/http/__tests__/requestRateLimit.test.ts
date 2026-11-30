import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockLimit, mockRatelimit, mockSlidingWindow } = vi.hoisted(() => ({
  mockLimit: vi.fn(),
  mockRatelimit: vi.fn(),
  mockSlidingWindow: vi.fn(() => "sliding-window-config"),
}));

const disabledConfig = {
  enabled: false,
  redisUrl: "",
  redisToken: "",
  prefix: "bp::rl",
  window: "1m",
  windowMs: 60000,
  limit: 10,
};

const enabledConfig = {
  enabled: true,
  redisUrl: "https://redis.example.com",
  redisToken: "test-token",
  prefix: "bp::rl",
  window: "1m",
  windowMs: 60000,
  limit: 10,
};

function makeMocks(config: typeof disabledConfig) {
  mockRatelimit.mockImplementation(() => ({ limit: mockLimit }));
  Object.assign(mockRatelimit, { slidingWindow: mockSlidingWindow });

  vi.doMock("@upstash/ratelimit", () => {
    return { Ratelimit: mockRatelimit };
  });

  vi.doMock("@upstash/redis", () => ({
    Redis: vi.fn().mockImplementation(() => ({})),
  }));

  vi.stubEnv("UPSTASH_REDIS_REST_URL", config.redisUrl);
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", config.redisToken);
  vi.stubEnv("RATE_LIMIT_PREFIX", config.prefix);
  vi.stubEnv("RATE_LIMIT_WINDOW", config.window);
  vi.stubEnv("RATE_LIMIT_MAX_REQUESTS", String(config.limit));
}

async function importWithConfig(config: typeof disabledConfig) {
  vi.resetModules();
  makeMocks(config);
  const mod = await import("@/lib/http/requestRateLimit");
  return mod.enforceApiRateLimit;
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("enforceApiRateLimit", () => {
  it("allows request when rate limiting is disabled (no redis)", async () => {
    const enforceApiRateLimit = await importWithConfig(disabledConfig);
    const request = new Request("http://localhost/api/test");
    const result = await enforceApiRateLimit(request);
    expect(result.allowed).toBe(true);
    expect(result.response).toBeUndefined();
  });

  it("still limits a burst when redis is unavailable", async () => {
    const enforceApiRateLimit = await importWithConfig(disabledConfig);
    const request = new Request("http://localhost/api/test", {
      headers: { "x-vercel-forwarded-for": "203.0.113.20" },
    });

    const results = [];
    for (let index = 0; index <= disabledConfig.limit; index += 1) {
      results.push(await enforceApiRateLimit(request));
    }

    expect(results.at(-1)?.allowed).toBe(false);
    expect(results.at(-1)?.response?.status).toBe(429);
  });

  it("allows request when limiter returns success", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "1.2.3.4" },
    });
    const result = await enforceApiRateLimit(request);
    expect(mockSlidingWindow).toHaveBeenCalledWith(10, "60000 ms");
    expect(result.allowed).toBe(true);
    expect(result.limit).toBe(10);
    expect(result.remaining).toBe(9);
  });

  it("blocks request with 429 response when rate limited", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    const resetTime = Date.now() + 30000;
    mockLimit.mockResolvedValueOnce({
      success: false,
      limit: 10,
      remaining: 0,
      reset: resetTime,
    });

    const request = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "1.2.3.4" },
    });
    const result = await enforceApiRateLimit(request);

    expect(result.allowed).toBe(false);
    expect(result.response).toBeDefined();
    expect(result.response!.status).toBe(429);
    expect(result.response!.headers.get("Retry-After")).toBeTruthy();
    expect(result.response!.headers.get("X-RateLimit-Limit")).toBe("10");
    expect(result.response!.headers.get("X-RateLimit-Remaining")).toBe("0");

    const body = await result.response!.json();
    expect(body.error).toContain("Too many requests");
    expect(body.retryAfter).toBeTruthy();
  });

  it("allows request gracefully when limiter throws", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockRejectedValueOnce(new Error("Redis connection failed"));

    const request = new Request("http://localhost/api/test");
    const result = await enforceApiRateLimit(request);
    expect(result.allowed).toBe(true);
    expect(result.response).toBeUndefined();
  });

  it("uses custom identifier when provided", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test");
    await enforceApiRateLimit(request, "custom-user-123");
    expect(mockLimit).toHaveBeenCalledWith("/api/test:custom-user-123");
  });

  it("uses Vercel's platform IP when running on Vercel", async () => {
    vi.stubEnv("VERCEL", "1");
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "10.0.0.1, 10.0.0.2" },
    });
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("/api/test:10.0.0.1");
  });

  it("prefers Vercel's platform-specific IP header", async () => {
    vi.stubEnv("VERCEL", "1");
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: {
        "x-forwarded-for": "10.0.0.1",
        "x-vercel-forwarded-for": "203.0.113.20",
      },
    });
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("/api/test:203.0.113.20");
  });

  it("uses App Hosting's client IP header on Cloud Run", async () => {
    vi.stubEnv("K_SERVICE", "web");
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: {
        "x-forwarded-for": "10.0.0.1",
        "x-fah-client-ip": "203.0.113.30",
      },
    });
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("/api/test:203.0.113.30");
  });

  it("does not trust generic proxy headers outside a recognized proxy", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: {
        "x-client-ip": "1.2.3.4",
        "x-forwarded-for": "5.6.7.8",
        "x-real-ip": "9.9.9.9",
      },
    });
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("/api/test:anonymous");
  });

  it("uses Cloudflare's connecting IP when the Cloudflare marker is present", async () => {
    vi.stubEnv("CF_PAGES", "1");
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: {
        "cf-connecting-ip": "7.7.7.7",
        "cf-ray": "abc123-BUF",
      },
    });
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("/api/test:7.7.7.7");
  });

  it("does not trust Cloudflare headers without the trusted deployment signal", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test", {
      headers: {
        "cf-connecting-ip": "7.7.7.7",
        "cf-ray": "abc123-BUF",
      },
    });
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("/api/test:anonymous");
  });

  it("keeps distributed limits isolated by endpoint", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    await enforceApiRateLimit(
      new Request("http://localhost/api/first"),
      "same-identifier",
    );
    await enforceApiRateLimit(
      new Request("http://localhost/api/second"),
      "same-identifier",
    );

    expect(mockLimit).toHaveBeenNthCalledWith(1, "/api/first:same-identifier");
    expect(mockLimit).toHaveBeenNthCalledWith(2, "/api/second:same-identifier");
  });

  it("evicts the oldest memory bucket at the capacity boundary", async () => {
    const enforceApiRateLimit = await importWithConfig(disabledConfig);
    const requestFor = (path: string) => new Request(`http://localhost${path}`);

    await enforceApiRateLimit(requestFor("/api/fill/oldest"));
    for (let index = 0; index < 10_000; index += 1) {
      await enforceApiRateLimit(requestFor(`/api/fill/${index}`));
    }

    const oldest = await enforceApiRateLimit(requestFor("/api/fill/oldest"));
    const newest = await enforceApiRateLimit(requestFor("/api/fill/9999"));

    expect(oldest.remaining).toBe(9);
    expect(newest.remaining).toBe(8);
  });
});

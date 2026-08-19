import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted values ───────────────────────────────────────────────────
const { mockLimit, mockSlidingWindow } = vi.hoisted(() => ({
  mockLimit: vi.fn(),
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
  vi.doMock("@upstash/ratelimit", () => {
    const RatelimitClass = vi.fn().mockImplementation(() => ({
      limit: mockLimit,
    }));
    // Static method used in createLimiter
    (RatelimitClass as any).slidingWindow = mockSlidingWindow;
    return { Ratelimit: RatelimitClass };
  });

  vi.doMock("@upstash/redis", () => ({
    Redis: vi.fn().mockImplementation(() => ({})),
  }));

  vi.doMock("@/utils/logger", () => ({
    logger: { warn: vi.fn(), error: vi.fn(), log: vi.fn(), info: vi.fn() },
  }));

  vi.doMock("@/utils/env", () => ({
    getRateLimitConfig: () => config,
  }));
}

async function importWithConfig(config: typeof disabledConfig) {
  vi.resetModules();
  makeMocks(config);
  const mod = await import("../rateLimit");
  return mod.enforceApiRateLimit;
}

beforeEach(() => {
  vi.clearAllMocks();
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
    expect(mockLimit).toHaveBeenCalledWith("custom-user-123");
  });

  it("extracts IP from x-forwarded-for header", async () => {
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
    expect(mockLimit).toHaveBeenCalledWith("10.0.0.1");
  });

  it("falls back to anonymous when no IP headers present", async () => {
    const enforceApiRateLimit = await importWithConfig(enabledConfig);
    mockLimit.mockResolvedValueOnce({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Date.now() + 60000,
    });

    const request = new Request("http://localhost/api/test");
    await enforceApiRateLimit(request);
    expect(mockLimit).toHaveBeenCalledWith("anonymous");
  });
});

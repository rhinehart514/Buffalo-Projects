import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LIMIT = 10;

async function freshLimiter() {
  vi.resetModules();
  const mod = await import("@/services/http/requestRateLimit");
  return mod.enforceApiRateLimit;
}

function request(headers: Record<string, string> = {}, path = "/api/test") {
  return new Request(`http://localhost${path}`, { headers });
}

beforeEach(() => {
  vi.stubEnv("RATE_LIMIT_WINDOW", "1m");
  vi.stubEnv("RATE_LIMIT_MAX_REQUESTS", String(LIMIT));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("enforceApiRateLimit", () => {
  it("allows requests up to the limit, then answers 429 with retry headers", async () => {
    const enforceApiRateLimit = await freshLimiter();
    for (let index = 0; index < LIMIT; index += 1) {
      const result = await enforceApiRateLimit(request());
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(LIMIT - index - 1);
    }

    const { response } = await enforceApiRateLimit(request());
    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toMatch(/^\d+$/);
    expect(response?.headers.get("X-RateLimit-Limit")).toBe(String(LIMIT));
    expect(response?.headers.get("X-RateLimit-Remaining")).toBe("0");
    const body = await response?.json();
    expect(body.error).toContain("Too many requests");
    expect(body.retryAfter).toBeTruthy();
  });

  it("uses a route's own limit when it passes one", async () => {
    const enforceApiRateLimit = await freshLimiter();
    await enforceApiRateLimit(request(), "person", { limit: 1 });
    const second = await enforceApiRateLimit(request(), "person", { limit: 1 });
    expect(second.allowed).toBe(false);
  });

  it("counts each identifier and each endpoint separately", async () => {
    const enforceApiRateLimit = await freshLimiter();
    await enforceApiRateLimit(request({}, "/api/first"), "one");
    for (const [path, identifier] of [
      ["/api/first", "two"],
      ["/api/second", "one"],
    ] as const) {
      const result = await enforceApiRateLimit(request({}, path), identifier);
      expect(result.remaining).toBe(LIMIT - 1);
    }
  });

  it.each([
    {
      name: "App Hosting's client IP header on Cloud Run",
      env: "K_SERVICE",
      header: "x-fah-client-ip",
      extra: { "x-forwarded-for": "10.0.0.1" },
    },
    {
      name: "Cloudflare's connecting IP behind Cloudflare",
      env: "CF_PAGES",
      header: "cf-connecting-ip",
      extra: { "cf-ray": "abc123-BUF" },
    },
  ])("tells clients apart by $name", async ({ env, header, extra }) => {
    vi.stubEnv(env, "1");
    const enforceApiRateLimit = await freshLimiter();
    await enforceApiRateLimit(request({ ...extra, [header]: "203.0.113.30" }));
    const other = await enforceApiRateLimit(
      request({ ...extra, [header]: "203.0.113.31" }),
    );
    expect(other.remaining).toBe(LIMIT - 1);
  });

  it("does not let proxy headers split the budget outside a trusted proxy", async () => {
    const enforceApiRateLimit = await freshLimiter();
    await enforceApiRateLimit(request({ "x-forwarded-for": "5.6.7.8" }));
    const rotated = await enforceApiRateLimit(
      request({ "cf-connecting-ip": "7.7.7.7", "cf-ray": "abc123-BUF" }),
    );
    expect(rotated.remaining).toBe(LIMIT - 2);
  });

  it("evicts the oldest memory bucket at the capacity boundary", async () => {
    const enforceApiRateLimit = await freshLimiter();
    await enforceApiRateLimit(request({}, "/api/fill/oldest"));
    for (let index = 0; index < 10_000; index += 1) {
      await enforceApiRateLimit(request({}, `/api/fill/${index}`));
    }

    const oldest = await enforceApiRateLimit(request({}, "/api/fill/oldest"));
    const newest = await enforceApiRateLimit(request({}, "/api/fill/9999"));
    expect(oldest.remaining).toBe(9);
    expect(newest.remaining).toBe(8);
  });
});

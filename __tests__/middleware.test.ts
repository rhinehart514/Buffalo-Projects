import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock next/server ─────────────────────────────────────────────────
// We need to simulate NextRequest and NextResponse for the middleware.
// The real ones are complex, so we build minimal fakes.

class MockHeaders {
  private map = new Map<string, string>();

  constructor(init?: Record<string, string>) {
    if (init) {
      for (const [k, v] of Object.entries(init)) {
        this.map.set(k.toLowerCase(), v);
      }
    }
  }

  get(key: string) {
    return this.map.get(key.toLowerCase()) ?? null;
  }

  set(key: string, value: string) {
    this.map.set(key.toLowerCase(), value);
  }

  has(key: string) {
    return this.map.has(key.toLowerCase());
  }

  entries() {
    return this.map.entries();
  }
}

class MockCookies {
  private store = new Map<string, string>();

  constructor(cookies?: Record<string, string>) {
    if (cookies) {
      for (const [k, v] of Object.entries(cookies)) {
        this.store.set(k, v);
      }
    }
  }

  get(name: string) {
    const val = this.store.get(name);
    return val !== undefined ? { value: val } : undefined;
  }
}

function createMockRequest(url: string, cookies?: Record<string, string>) {
  const parsed = new URL(url);
  return {
    url,
    nextUrl: parsed,
    cookies: new MockCookies(cookies),
    headers: new MockHeaders(),
  };
}

// Track what NextResponse methods return
let nextResponseCalls: { type: string; url?: string; status?: number }[] = [];

vi.mock("next/server", () => {
  return {
    NextResponse: {
      next: vi.fn(() => {
        const headers = new MockHeaders();
        nextResponseCalls.push({ type: "next" });
        return { headers, type: "next" };
      }),
      redirect: vi.fn((url: URL | string, status?: number) => {
        const headers = new MockHeaders();
        const urlStr = typeof url === "string" ? url : url.toString();
        nextResponseCalls.push({ type: "redirect", url: urlStr, status });
        return { headers, type: "redirect", redirectUrl: urlStr, status };
      }),
    },
  };
});

// ── Import middleware after mocks ────────────────────────────────────
// We need to handle the COMING_SOON_MODE env var
const originalEnv = { ...process.env };

beforeEach(() => {
  vi.clearAllMocks();
  nextResponseCalls = [];
  process.env = { ...originalEnv };
  delete process.env["COMING_SOON_MODE"];
});

// Use a fresh import for each describe block to reset COMING_SOON_MODE evaluation
async function getMiddleware() {
  // Reset module cache so COMING_SOON_MODE is re-evaluated
  vi.resetModules();

  // Re-mock next/server since resetModules clears it
  vi.doMock("next/server", () => ({
    NextResponse: {
      next: vi.fn(() => {
        const headers = new MockHeaders();
        nextResponseCalls.push({ type: "next" });
        return { headers, type: "next" };
      }),
      redirect: vi.fn((url: URL | string, status?: number) => {
        const headers = new MockHeaders();
        const urlStr = typeof url === "string" ? url : url.toString();
        nextResponseCalls.push({ type: "redirect", url: urlStr, status });
        return { headers, type: "redirect", redirectUrl: urlStr, status };
      }),
    },
  }));

  const mod = await import("../middleware");
  return mod.middleware;
}

// =====================================================================
// Security headers
// =====================================================================
describe("middleware — security headers", () => {
  it("applies security headers to all responses", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/");
    const response = middleware(request as any);

    expect(response.headers.has("x-frame-options")).toBe(true);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-xss-protection")).toBe("1; mode=block");
    expect(response.headers.get("referrer-policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(response.headers.has("permissions-policy")).toBe(true);
  });
});

// =====================================================================
// Public paths
// =====================================================================
describe("middleware — public paths", () => {
  it("allows access to the home page without auth", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/");
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("allows access to /signin without auth", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/signin");
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("allows access to /opportunities without auth", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/opportunities");
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("redirects /program to /dashboard", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/program");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/dashboard");
    expect(response.status).toBe(301);
  });
});

// =====================================================================
// Protected paths
// =====================================================================
describe("middleware — protected paths", () => {
  it("redirects unauthenticated user from /dashboard to /signin", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/signin");
    expect(response.redirectUrl).toContain("redirect=%2Fdashboard");
  });

  it("redirects unauthenticated user from /edit/something", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/edit/project-1");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/signin");
  });

  it("redirects unauthenticated user from /admin", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/admin");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
  });

  it("includes source=middleware in redirect URL", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard");
    const response = middleware(request as any);

    expect(response.redirectUrl).toContain("source=middleware");
  });
});

// =====================================================================
// Auth cookie check
// =====================================================================
describe("middleware — auth cookie check", () => {
  it("allows access to protected path with buffalo-auth cookie", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard", {
      "buffalo-auth": "1",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("allows access with __session cookie (>20 chars)", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard", {
      __session: "a-valid-firebase-session-token-that-is-long-enough",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("rejects __session cookie that is too short", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard", {
      __session: "short",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
  });

  it("allows access with legacy buffalo-auth-token cookie (>20 chars)", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard", {
      "buffalo-auth-token": "a-legacy-token-that-is-definitely-long-enough",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });
});

// =====================================================================
// Legacy redirects (301)
// =====================================================================
describe("middleware — legacy redirects", () => {
  it("redirects /curriculum to /dashboard with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/curriculum");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/dashboard");
    expect(response.status).toBe(301);
  });

  it("redirects /curriculum/builder to /dashboard with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/curriculum/builder",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/dashboard");
    expect(response.status).toBe(301);
  });

  it("redirects /profile to /dashboard with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/profile");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/dashboard");
    expect(response.status).toBe(301);
  });

  it("redirects /gallery to /dashboard with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/gallery");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/dashboard");
    expect(response.status).toBe(301);
  });

  it("redirects /projects to /dashboard with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/projects");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/dashboard");
    expect(response.status).toBe(301);
  });

  it("redirects /workspace/CODE to /edit/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/workspace/my-project",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/edit/my-project");
    expect(response.status).toBe(301);
  });

  it("does NOT redirect /workspace/new", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/workspace/new", {
      "buffalo-auth": "1",
    });
    const response = middleware(request as any);

    // Should pass through to auth check, not redirect to /edit/new
    expect(response.type).toBe("next");
  });

  it("redirects /showcase/CODE to /edit/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/showcase/my-showcase",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/edit/my-showcase");
    expect(response.status).toBe(301);
  });

  it("redirects /project/CODE to /edit/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/project/my-proj");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/edit/my-proj");
    expect(response.status).toBe(301);
  });
});

// =====================================================================
// Coming soon mode
// =====================================================================
describe("middleware — coming soon mode", () => {
  it("redirects non-exempt paths to /coming-soon", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/dashboard");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/coming-soon");
  });

  it("allows /coming-soon page itself", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/coming-soon");
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("allows /_next static assets in coming soon mode", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/_next/static/chunk.js",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("allows /api routes in coming soon mode", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/api/health");
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });
});

// =====================================================================
// Local project cookie access
// =====================================================================
// NOTE: /project/CODE paths hit the legacy redirect FIRST (to /edit/CODE),
// so the local cookie check at the bottom of the middleware only applies
// to project paths that weren't caught by the legacy redirect. In practice,
// /project/new is the only non-redirected /project/ path. The cookie logic
// is defense-in-depth for edge cases.
describe("middleware — local project cookie", () => {
  it("/project/BUF-ABCD is caught by legacy redirect before cookie check", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/project/BUF-ABCD",
      { bp_local_projects: "BUF-ABCD|BUF-EFGH" },
    );
    const response = middleware(request as any);

    // Legacy redirect takes priority — redirects to /edit/BUF-ABCD
    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/edit/BUF-ABCD");
    expect(response.status).toBe(301);
  });

  it("/project/invalid-code also gets legacy redirect", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/project/invalid-code",
      { bp_local_projects: "invalid-code" },
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/edit/invalid-code");
  });
});

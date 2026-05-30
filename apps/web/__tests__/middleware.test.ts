import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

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
  // Default the clock to AFTER the soft-launch gate lifts (2026-06-01) so the
  // temporary access gate is transparent to every test below. The gate's own
  // tests wind the clock back. Keeps the suite independent of the wall clock.
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-02T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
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
});

// =====================================================================
// Protected paths
// =====================================================================
describe("middleware — protected paths", () => {
  it("redirects unauthenticated user from /app to /signin", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/app");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/signin");
    expect(response.redirectUrl).toContain("redirect=%2Fapp");
  });

  it("canonicalizes legacy project detail routes before auth", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/app/projects/project-1",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/project-1");
    expect(response.status).toBe(301);
  });

  it("redirects unauthenticated user from /admin", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/admin");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
  });

  it("includes source=middleware in redirect URL", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/app");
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
    const request = createMockRequest("http://localhost:3000/app", {
      "buffalo-auth": "1",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("allows access with __session cookie (>20 chars)", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/app", {
      __session: "a-valid-firebase-session-token-that-is-long-enough",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("next");
  });

  it("rejects __session cookie that is too short", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/app", {
      __session: "short",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
  });

  it("allows access with legacy buffalo-auth-token cookie (>20 chars)", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/app", {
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
  it("redirects /profile to /app with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/profile");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app");
    expect(response.status).toBe(301);
  });

  it("redirects /gallery to /app with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/gallery");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app");
    expect(response.status).toBe(301);
  });

  it("redirects /projects to /app with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/projects");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app");
    expect(response.status).toBe(301);
  });

  it("redirects /workspace/CODE to /app/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/workspace/my-project",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/my-project");
    expect(response.status).toBe(301);
  });

  it("redirects /workspace/new to /app/projects/new", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/workspace/new", {
      "buffalo-auth": "1",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/projects/new");
    expect(response.status).toBe(301);
  });

  it("redirects /showcase/CODE to /app/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/showcase/my-showcase",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/my-showcase");
    expect(response.status).toBe(301);
  });

  it("redirects /project/CODE to /app/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/project/my-proj");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/my-proj");
    expect(response.status).toBe(301);
  });
});

// =====================================================================
// Maintenance mode
// =====================================================================
describe("middleware — coming soon mode", () => {
  it("redirects non-launch paths to the launch surface", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/programs");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toBe("http://localhost:3000/");
  });

  it("allows public launch routes", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const paths = [
      "/",
      "/join",
      "/mentors",
      "/developers",
      "/agents",
      "/b/test-builder",
      "/llms.txt",
      "/.well-known/buffalo.json",
    ];

    for (const path of paths) {
      const request = createMockRequest(`http://localhost:3000${path}`);
      const response = middleware(request as any);

      expect(response.type).toBe("next");
    }
  });

  it("keeps the normal auth guard for protected launch routes", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/app/settings");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/signin");
    expect(response.redirectUrl).toContain("redirect=%2Fapp%2Fsettings");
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
// NOTE: /project/CODE paths hit the legacy redirect FIRST (to canonical app detail),
// so the local cookie check at the bottom of the middleware only applies
// to project paths that weren't caught by the legacy redirect. In practice,
// legacy project routes now canonicalize before local cookie handling.
describe("middleware — local project cookie", () => {
  it("/project/BUF-ABCD is caught by legacy redirect before cookie check", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/project/BUF-ABCD",
      { bp_local_projects: "BUF-ABCD|BUF-EFGH" },
    );
    const response = middleware(request as any);

    // Legacy redirect takes priority — redirects to /app/BUF-ABCD
    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/BUF-ABCD");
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
    expect(response.redirectUrl).toContain("/app/invalid-code");
  });
});

// =====================================================================
// Soft-launch access gate (temporary, self-lifts 2026-06-01)
// =====================================================================
describe("middleware — soft-launch access gate", () => {
  // Wind the clock back to before the gate lifts so it is active.
  const BEFORE_LIFT = new Date("2026-05-30T12:00:00Z");

  it("redirects gated entry routes to /unlock when no code cookie", async () => {
    const middleware = await getMiddleware();
    vi.setSystemTime(BEFORE_LIFT);
    for (const path of [
      "/app",
      "/app/settings",
      "/signin",
      "/signup",
      "/join",
    ]) {
      const request = createMockRequest(`http://localhost:3000${path}`);
      const response = middleware(request as any);

      expect(response.type).toBe("redirect");
      expect(response.redirectUrl).toContain("/unlock");
      expect(response.redirectUrl).toContain(
        `redirect=${encodeURIComponent(path)}`,
      );
    }
  });

  it("lets a visitor with the valid code cookie through to the auth guard", async () => {
    const middleware = await getMiddleware();
    vi.setSystemTime(BEFORE_LIFT);
    const request = createMockRequest("http://localhost:3000/app", {
      bp_gate: "buffalo2026",
    });
    const response = middleware(request as any);

    // Past the gate, the normal auth guard kicks in (no auth cookie → /signin).
    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/signin");
  });

  it("ignores a forged/invalid code cookie and still sends to /unlock", async () => {
    const middleware = await getMiddleware();
    vi.setSystemTime(BEFORE_LIFT);
    const request = createMockRequest("http://localhost:3000/app", {
      bp_gate: "1",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/unlock");
  });

  it("leaves public routes reachable while the gate is up", async () => {
    const middleware = await getMiddleware();
    vi.setSystemTime(BEFORE_LIFT);
    for (const path of ["/", "/b/test-builder", "/legal", "/developers"]) {
      const request = createMockRequest(`http://localhost:3000${path}`);
      const response = middleware(request as any);

      expect(response.type).toBe("next");
    }
  });

  it("stops gating once the lift date has passed", async () => {
    const middleware = await getMiddleware();
    vi.setSystemTime(new Date("2026-06-02T00:00:00Z"));
    const request = createMockRequest("http://localhost:3000/app");
    const response = middleware(request as any);

    // Gate inert → falls through to the auth guard, not /unlock.
    expect(response.redirectUrl).not.toContain("/unlock");
    expect(response.redirectUrl).toContain("/signin");
  });
});

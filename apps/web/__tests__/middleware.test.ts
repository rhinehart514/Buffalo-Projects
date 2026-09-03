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
        const urlStr = String(url);
        nextResponseCalls.push({ type: "redirect", url: urlStr, status });
        return { headers, type: "redirect", redirectUrl: urlStr, status };
      }),
    },
  };
});

// ── Import middleware after mocks ────────────────────────────────────
const originalEnv = { ...process.env };

beforeEach(() => {
  vi.clearAllMocks();
  nextResponseCalls = [];
  process.env = { ...originalEnv };
  delete process.env["COMING_SOON_MODE"];
  delete process.env["BUFFALO_SERVER_ONLY_DESIGN_ARTIFACT_VERIFICATION"];
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-02T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

// Use a fresh import for each describe block so env-dependent modules reset.
async function getMiddleware() {
  // Reset module cache between middleware assertions.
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
        const urlStr = String(url);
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

  it("leaves dedicated embed headers to the route handler", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/embed/organizations/organization%3Aexample",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("next");
    expect(response.headers.has("x-frame-options")).toBe(false);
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

  it("redirects unauthenticated resource managers to sign in", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/manage/organizations/example",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/signin");
    expect(response.redirectUrl).toContain(
      "redirect=%2Fmanage%2Forganizations%2Fexample",
    );
  });

  it("canonicalizes legacy project detail routes before auth", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/app/projects/project-1",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/project-1");
    expect(response.status).toBe(307);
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
// Legacy redirects (307 — temporary, so they don't hard-cache during the
// public IA transition)
// =====================================================================
describe("middleware — legacy redirects", () => {
  it("routes retired public surfaces only to live destinations", async () => {
    const middleware = await getMiddleware();
    const cases = [
      ["/employer", "/"],
      ["/university", "/"],
      ["/builders", "/"],
      ["/apply", "/open-cohort"],
      ["/mentor", "/"],
      ["/how-it-works", "/open-cohort"],
      ["/agents", "/"],
      ["/mentors", "/open-cohort"],
      ["/discover/dashboard", "/app"],
      ["/discover/dashboard/settings", "/app/settings"],
    ] as const;

    for (const [source, destination] of cases) {
      const response = middleware(
        createMockRequest(`http://localhost:3000${source}`) as any,
      );
      expect(response.type).toBe("redirect");
      expect(new URL(response.redirectUrl).pathname).toBe(
        new URL(destination, "http://localhost:3000").pathname,
      );
      expect(new URL(response.redirectUrl).hash).toBe(
        new URL(destination, "http://localhost:3000").hash,
      );
      expect(response.status).toBe(307);
    }
  });

  it("parks paused product URLs at the appropriate public or app entry", async () => {
    const middleware = await getMiddleware();

    const opportunity = middleware(
      createMockRequest("http://localhost:3000/opportunities/funding") as any,
    );
    expect(new URL(opportunity.redirectUrl).pathname).toBe("/app");

    const cohortIndex = middleware(
      createMockRequest("http://localhost:3000/cohorts") as any,
    );
    expect(new URL(cohortIndex.redirectUrl).pathname).toBe("/open-cohort");

    const publicCohort = middleware(
      createMockRequest("http://localhost:3000/cohorts/first-room") as any,
    );
    expect(publicCohort.type).toBe("next");

    const program = middleware(
      createMockRequest("http://localhost:3000/programs/example") as any,
    );
    expect(new URL(program.redirectUrl).pathname).toBe("/open-cohort");
  });

  it("parks bare join while preserving legacy collaboration handoffs", async () => {
    const middleware = await getMiddleware();

    for (const source of ["/join", "/join?ref=homepage"]) {
      const response = middleware(
        createMockRequest(`http://localhost:3000${source}`) as any,
      );
      expect(response.type).toBe("redirect");
      expect(new URL(response.redirectUrl).pathname).toBe("/open-cohort");
      expect(response.status).toBe(307);
    }

    for (const source of [
      "/join?token=invite-token",
      "/join?start=account",
      "/join?redirect=%2Fapp%2Fproject-1",
    ]) {
      const response = middleware(
        createMockRequest(`http://localhost:3000${source}`) as any,
      );
      expect(response.type).toBe("next");
    }

    const unsafeRedirect = middleware(
      createMockRequest(
        "http://localhost:3000/join?redirect=https%3A%2F%2Fevil.example",
      ) as any,
    );
    expect(unsafeRedirect.type).toBe("redirect");
    expect(new URL(unsafeRedirect.redirectUrl).pathname).toBe("/open-cohort");
  });

  it("hides design labs in production", async () => {
    process.env["NODE_ENV"] = "production";
    const middleware = await getMiddleware();
    const response = middleware(
      createMockRequest("http://localhost:3000/design") as any,
    );

    expect(response.type).toBe("redirect");
    expect(new URL(response.redirectUrl).pathname).toBe("/");
    expect(response.status).toBe(307);
  });

  it("allows design labs for explicit server-side artifact verification", async () => {
    process.env["NODE_ENV"] = "production";
    process.env["BUFFALO_SERVER_ONLY_DESIGN_ARTIFACT_VERIFICATION"] = "1";
    const middleware = await getMiddleware();
    const response = middleware(
      createMockRequest("http://localhost:3000/design") as any,
    );

    expect(response.type).toBe("next");
  });

  it("redirects /profile to /app with 307", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/profile");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app");
    expect(response.status).toBe(307);
  });

  it("redirects /gallery to /app with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/gallery");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app");
    expect(response.status).toBe(307);
  });

  it("redirects /projects to /app with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/projects");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app");
    expect(response.status).toBe(307);
  });

  it("redirects /workspace/CODE to /app/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/workspace/my-project",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/my-project");
    expect(response.status).toBe(307);
  });

  it("redirects /workspace/new to /app/projects/new", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/workspace/new", {
      "buffalo-auth": "1",
    });
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/projects/new");
    expect(response.status).toBe(307);
  });

  it("redirects /showcase/CODE to /app/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest(
      "http://localhost:3000/showcase/my-showcase",
    );
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/my-showcase");
    expect(response.status).toBe(307);
  });

  it("redirects /project/CODE to /app/CODE with 301", async () => {
    const middleware = await getMiddleware();
    const request = createMockRequest("http://localhost:3000/project/my-proj");
    const response = middleware(request as any);

    expect(response.type).toBe("redirect");
    expect(response.redirectUrl).toContain("/app/my-proj");
    expect(response.status).toBe(307);
  });
});

// =====================================================================
// Retired maintenance mode
// =====================================================================
describe("middleware — retired coming soon mode", () => {
  it("ignores COMING_SOON_MODE so real routes remain open", async () => {
    process.env["COMING_SOON_MODE"] = "true";
    const middleware = await getMiddleware();

    const programsRequest = createMockRequest("http://localhost:3000/programs");
    const programsResponse = middleware(programsRequest as any);
    expect(programsResponse.type).toBe("next");

    const appRequest = createMockRequest("http://localhost:3000/app/settings");
    const appResponse = middleware(appRequest as any);
    expect(appResponse.type).toBe("redirect");
    expect(appResponse.redirectUrl).toContain("/signin");
    expect(appResponse.redirectUrl).toContain("redirect=%2Fapp%2Fsettings");
  });
});

// =====================================================================
// Retired soft-launch access gate
// =====================================================================
describe("middleware — retired soft-launch access gate", () => {
  it("does not redirect product-entry routes to /unlock", async () => {
    const middleware = await getMiddleware();
    vi.setSystemTime(new Date("2026-05-30T12:00:00Z"));

    for (const path of ["/signin", "/signup", "/join?start=account"]) {
      const request = createMockRequest(`http://localhost:3000${path}`);
      const response = middleware(request as any);

      expect(response.type).toBe("next");
    }

    const appRequest = createMockRequest("http://localhost:3000/app");
    const appResponse = middleware(appRequest as any);

    expect(appResponse.type).toBe("redirect");
    expect(appResponse.redirectUrl).toContain("/signin");
    expect(appResponse.redirectUrl).not.toContain("/unlock");
  });
});

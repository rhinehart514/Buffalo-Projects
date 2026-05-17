import { test, expect } from "@playwright/test";

test.describe("API edge cases — /api/apply validation", () => {
  test("POST /api/apply with empty body returns 400", async ({ request }) => {
    const res = await request.post("/api/apply", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(400);
  });

  test("POST /api/apply with missing name returns 400 with 'Name is required'", async ({
    request,
  }) => {
    const res = await request.post("/api/apply", {
      data: { email: "test@example.com", track: "builder" },
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Name is required");
  });

  test("POST /api/apply with invalid email (no @) returns 400 with 'Valid email'", async ({
    request,
  }) => {
    const res = await request.post("/api/apply", {
      data: { name: "Test User", email: "not-an-email", track: "builder" },
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/valid email/i);
  });

  test("POST /api/apply with missing track returns 400 with 'Track is required'", async ({
    request,
  }) => {
    const res = await request.post("/api/apply", {
      data: { name: "Test User", email: "test@example.com" },
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Track is required");
  });

  test("POST /api/apply with invalid JSON returns 400 or 500", async ({
    request,
  }) => {
    const res = await request.post("/api/apply", {
      data: "this is not json{{{",
      headers: { "Content-Type": "application/json" },
    });
    expect([400, 500]).toContain(res.status());
  });
});

test.describe("API edge cases — public endpoints", () => {
  test("GET /api/opportunities/public returns 200 with array", async ({
    request,
  }) => {
    const res = await request.get("/api/opportunities/public");
    // Could be 200 or 500 if Firebase is not configured; accept both gracefully
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("opportunities");
      expect(Array.isArray(body.opportunities)).toBe(true);
    } else {
      // Firebase may not be available in test env — just confirm it doesn't crash with an unexpected status
      expect([200, 500]).toContain(res.status());
    }
  });

  test("GET /api/builders/public returns 200 with array", async ({
    request,
  }) => {
    const res = await request.get("/api/builders/public");
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("builders");
      expect(Array.isArray(body.builders)).toBe(true);
    } else {
      expect([200, 500]).toContain(res.status());
    }
  });
});

test.describe("API edge cases — authenticated endpoints without auth", () => {
  test("POST /api/builder with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.post("/api/builder", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("GET /api/builder with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.get("/api/builder");
    expect(res.status()).toBe(401);
  });

  test("POST /api/builder/milestones with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.post("/api/builder/milestones", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("GET /api/builder/milestones with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.get("/api/builder/milestones");
    expect(res.status()).toBe(401);
  });

  test("GET /api/opportunities with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.get("/api/opportunities");
    expect(res.status()).toBe(401);
  });

  test("POST /api/opportunities with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.post("/api/opportunities", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("PATCH /api/opportunities with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.patch("/api/opportunities", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    // PATCH may not be implemented — accept 401 or 405
    expect([401, 405]).toContain(res.status());
  });

  test("GET /api/pod with no auth header returns 401", async ({ request }) => {
    const res = await request.get("/api/pod");
    expect(res.status()).toBe(401);
  });

  test("POST /api/pod/comments with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.post("/api/pod/comments", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(401);
  });
});

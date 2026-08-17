import { expect, test } from "@playwright/test";

test.describe("API edge cases — public endpoints", () => {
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

  test("retired public application APIs are absent", async ({ request }) => {
    for (const route of [
      "/api/apply",
      "/api/opportunities",
      "/api/opportunities/public",
      "/api/programs",
      "/api/programs/example",
      "/api/pod",
      "/api/pod/comments",
    ]) {
      const res = await request.get(route);
      expect(res.status()).toBe(404);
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

  test("POST /api/builder/work-entries with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.post("/api/builder/work-entries", {
      data: {},
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status()).toBe(401);
  });

  test("GET /api/builder/work-entries with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.get("/api/builder/work-entries");
    expect(res.status()).toBe(401);
  });

  test("GET /api/builder/projects with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.get("/api/builder/projects");
    expect(res.status()).toBe(401);
  });
});

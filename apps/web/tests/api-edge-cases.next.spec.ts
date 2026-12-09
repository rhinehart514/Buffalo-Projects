import { expect, test } from "@playwright/test";

test.describe("API edge cases — public endpoints", () => {
  test("retired public application APIs are absent", async ({ request }) => {
    for (const route of [
      "/api/apply",
      "/api/opportunities/public",
      "/api/programs",
      "/api/programs/example",
      "/api/pod",
      "/api/pod/comments",
      "/api/builders/public",
      "/api/mcp",
      "/network-mcp",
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

  test("GET /api/projects with no auth header returns 401", async ({
    request,
  }) => {
    const res = await request.get("/api/projects");
    expect(res.status()).toBe(401);
  });
});

import { expect, test } from "@playwright/test";

test.describe("API edge cases — public endpoints", () => {
  test(
    "GET /api/builders/public returns the seeded public record",
    { tag: "@emulator" },
    async ({ request }) => {
      const res = await request.get("/api/builders/public");
      expect(res.status()).toBe(200);

      const body = (await res.json()) as {
        builders: Array<{ handle: string }>;
        count: number;
      };
      expect(body.count).toBe(body.builders.length);
      expect(body.builders).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ handle: "dev-builder" }),
        ]),
      );
    },
  );

  test("retired public application APIs are absent", async ({ request }) => {
    for (const route of [
      "/api/apply",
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

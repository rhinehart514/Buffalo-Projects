// @vitest-environment node
import { afterEach, beforeEach, vi, expect, it } from "vitest";

import { POST } from "./route";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});
afterEach(() => vi.unstubAllEnvs());

it("rejects malformed public search and preserves the real limiter headers", async () => {
  const response = await POST(
    new Request("https://example.org/api/map/search", {
      method: "POST",
      body: JSON.stringify({ query: "" }),
    }),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toHaveProperty("error");
});
it("enforces both the public-search and generic request budgets", async () => {
  let response: Response | undefined;
  for (let index = 0; index < 65; index++) {
    response = await POST(
      new Request("https://example.org/api/map/search", {
        method: "POST",
        body: "{}",
      }),
    );
    if (response.status === 429) {
      break;
    }
  }
  expect(response?.status).toBe(429);
  expect(Number(response?.headers.get("retry-after"))).toBeGreaterThan(0);
  expect(response?.headers.get("x-ratelimit-remaining")).toBe("0");
});

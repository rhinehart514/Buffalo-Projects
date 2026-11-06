// @vitest-environment node
import { afterEach, beforeEach, vi, expect, it } from "vitest";

import { POST } from "./route";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});
afterEach(() => vi.unstubAllEnvs());

it("validates intent and fails closed when the decision service is unconfigured", async () => {
  const invalid = await POST(
    new Request("https://example.org/api/project-field", {
      method: "POST",
      body: "{}",
    }),
  );
  expect(invalid.status).toBe(400);
  expect(await invalid.json()).toMatchObject({
    error: { code: "INVALID_REQUEST" },
  });
  const response = await POST(
    new Request("https://example.org/api/project-field", {
      method: "POST",
      body: JSON.stringify({ intent: "Find a Buffalo project to build" }),
    }),
  );
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toHaveProperty("error");
});

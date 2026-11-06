// @vitest-environment node
import { afterEach, beforeEach, vi, expect, it } from "vitest";

import { GET, OPTIONS, POST } from "./route";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});
afterEach(() => vi.unstubAllEnvs());

it("serves the anonymous event discovery contract and bounded JSON-RPC failures", async () => {
  const about = GET(new Request("https://example.org/api/events/mcp"));
  expect(about.status).toBe(200);
  expect(await about.json()).toMatchObject({
    name: "Buffalo Events MCP",
    authentication: { required: false },
    tools: expect.arrayContaining(["search_events", "get_event"]),
  });
  expect(OPTIONS().status).toBe(204);
  const response = await POST(
    new Request("https://example.org/api/events/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "tools/list" }]),
    }),
  );
  expect(response.status).toBe(400);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(await response.json()).toMatchObject({ error: { code: -32600 } });
});

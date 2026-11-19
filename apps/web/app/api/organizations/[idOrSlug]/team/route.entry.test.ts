// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GET, POST } from "./route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  installAdminNetworkFixture("person:stranger", "stranger@example.org");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

const signedIn = (url: string, init: RequestInit = {}) =>
  new Request(url, {
    ...init,
    headers: { authorization: "Bearer stranger", ...init.headers },
  });

const params = { params: Promise.resolve({ idOrSlug: "missing" }) };

it("asks a signed-out visitor to sign in", async () => {
  const response = await GET(new Request("https://example.org/team"), params);
  expect(response.status).toBe(401);
});

it("tells a stranger nothing about a page they don't work on", async () => {
  const response = await GET(signedIn("https://example.org/team"), params);
  expect(response.status).toBe(404);
});

it("refuses a change it can't read", async () => {
  const response = await POST(
    signedIn("https://example.org/team", {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    }),
    params,
  );
  expect(response.status).toBe(400);
});

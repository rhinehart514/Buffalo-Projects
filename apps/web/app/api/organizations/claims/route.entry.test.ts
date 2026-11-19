// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GET } from "./route";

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

it("asks a signed-out visitor to sign in", async () => {
  const response = await GET(new Request("https://example.org/claims"));
  expect(response.status).toBe(401);
});

it("lists no requests for someone who made none", async () => {
  const response = await GET(signedIn("https://example.org/claims"));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ claims: [] });
});

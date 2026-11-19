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

it("treats a signed-out visitor as a visitor", async () => {
  const response = await GET(
    new Request("https://example.org/api/builder/me/page?handle=jordan"),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toMatch(/no-store/u);
  expect(await response.json()).toEqual({ owner: false });
});

it("never tells a signed-in stranger about someone else's page", async () => {
  const response = await GET(
    signedIn("https://example.org/api/builder/me/page?handle=jordan"),
  );
  expect(await response.json()).toEqual({ owner: false });
});

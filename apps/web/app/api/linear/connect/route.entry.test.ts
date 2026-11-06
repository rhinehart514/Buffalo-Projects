// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { DELETE, GET } from "./route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
function request(query = "", authenticated = true) {
  return new Request(`https://example.org/api/linear/connect${query}`, {
    headers: authenticated
      ? { authorization: "Bearer owner", accept: "application/json" }
      : {},
  });
}
beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  fixture = installAdminNetworkFixture("linear-owner", "owner@example.org");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});
it("reports only the authenticated builder's connection and removes its saved credentials", async () => {
  fixture.seed("builders/linear-owner", {
    email: "owner@example.org",
    linearAccessToken: "encrypted-fixture-token",
    linearWorkspaceName: "Owner workspace",
  });
  fixture.seed("builders/stranger", { linearAccessToken: "stranger-secret" });
  vi.stubEnv("LINEAR_CLIENT_ID", "client-fixture");
  expect(await (await GET(request("?action=status"))).json()).toEqual({
    connected: true,
    workspaceName: "Owner workspace",
    webhookRegistered: false,
    configured: true,
  });
  const removed = await DELETE(request());
  expect(removed.status).toBe(200);
  expect(await removed.json()).toEqual({ ok: true });
  expect(fixture.values.get("builders/linear-owner")).not.toHaveProperty(
    "linearAccessToken",
  );
  expect(fixture.values.get("builders/stranger")?.linearAccessToken).toBe(
    "stranger-secret",
  );
});
it("fails closed without an authenticated builder or configured OAuth", async () => {
  expect((await GET(request("", false))).status).toBe(401);
  expect((await DELETE(request("", false))).status).toBe(401);
  vi.stubEnv("LINEAR_CLIENT_ID", "");
  const unavailable = await GET(request());
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toEqual({
    error: "Linear OAuth not configured",
  });
});

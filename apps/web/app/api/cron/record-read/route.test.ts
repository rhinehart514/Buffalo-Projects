import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

beforeEach(() => {
  installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("CRON_SECRET", "night-secret");
  vi.stubEnv("GITHUB_TOKEN", "");
  vi.stubEnv("GITHUB_CLIENT_ID", "");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

function call(authorization?: string) {
  const headers = new Headers();
  if (authorization) {
    headers.set("Authorization", authorization);
  }
  return GET(
    new Request("https://buffaloprojects.com/api/cron/record-read", {
      headers,
    }),
  );
}

describe("GET /api/cron/record-read", () => {
  it("refuses a caller without the cron secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
  });

  it("reads every project with a source when the scheduler calls", async () => {
    const response = await call("Bearer night-secret");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      projects: 0,
      events: 0,
      keyedSources: 0,
      handoffRules: { projects: 0, handedBack: 0, opened: 0, closed: 0 },
    });
  });
});

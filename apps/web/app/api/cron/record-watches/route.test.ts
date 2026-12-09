import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

beforeEach(() => {
  installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("CRON_SECRET", "night-secret");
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
    new Request("https://buffaloprojects.com/api/cron/record-watches", {
      headers,
    }),
  );
}

describe("GET /api/cron/record-watches", () => {
  it("refuses a caller without the cron secret", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
  });

  // Cloud Scheduler retries a failed attempt, so a second call the same night
  // must find nothing left to run rather than run a watch twice.
  it("answers the scheduler and a retry the same way", async () => {
    const first = await call("Bearer night-secret");
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ran: 0, skipped: 0 });
    const retry = await call("Bearer night-secret");
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ ran: 0, skipped: 0 });
  });
});

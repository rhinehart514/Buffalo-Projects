// @vitest-environment node
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as runtime from "@/intelligence/runtime";

const run = vi.spyOn(runtime, "runDueWatches").mockResolvedValue({
  scanned: 1,
  completed: 1,
  failed: 0,
  limit: 5,
  delivery: "private_in_app_only",
  paidCalls: 0,
});
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/cron/intelligence-watches";
const cron = (authorization?: string) =>
  GET(
    new Request(url, {
      headers: authorization ? { Authorization: authorization } : {},
    }),
  );

beforeEach(() => {
  vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1");
  vi.stubEnv("BUFFALO_INTELLIGENCE_CRON_ENABLED", "1");
  vi.stubEnv("CRON_SECRET", "cron-secret");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/cron/intelligence-watches", () => {
  it("is unavailable unless intelligence and its cron are enabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_CRON_ENABLED", "0");
    expect((await cron("Bearer cron-secret")).status).toBe(404);
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    vi.stubEnv("BUFFALO_INTELLIGENCE_CRON_ENABLED", "1");
    expect((await cron("Bearer cron-secret")).status).toBe(404);
    expect(run).not.toHaveBeenCalled();
  });

  it("requires the exact cron bearer secret", async () => {
    expect((await cron()).status).toBe(401);
    expect((await cron("Bearer wrong")).status).toBe(401);
    expect((await cron("Bearer cron-secrex")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await cron("Bearer ")).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("runs due watches and reports failures without detail", async () => {
    const response = await cron("Bearer cron-secret");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      scanned: 1,
      paidCalls: 0,
    });

    run.mockRejectedValueOnce(new Error("store down"));
    const failed = await cron("Bearer cron-secret");
    expect(failed.status).toBe(503);
    await expect(failed.json()).resolves.toEqual({
      error: "Watch processing unavailable. Private state is retained.",
    });
  });
});

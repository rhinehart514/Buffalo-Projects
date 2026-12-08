// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as store from "@/projectRecord/store";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * GET /api/projects/:id/changes through its real handler: who may read, and
 * the cursor, limit and clock it hands the store. The store's ordering and
 * settle line run against the emulator in tests/projectRecord.
 */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");

const read = vi.spyOn(store, "readChanges").mockResolvedValue({
  changes: [],
  cursor: "2026-12-08T14:00:00.000Z~0",
  more: false,
});
const route = await import("./route");

const params = { params: Promise.resolve({ projectId: "p1" }) };
const get = (query = "") =>
  new Request(`https://buffaloprojects.com/api/projects/p1/changes${query}`);

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("GET /api/projects/:id/changes", () => {
  it("reads what changed after the cursor, for the signed-in person", async () => {
    const since = "2026-12-08T13:00:00.000Z~abc123";
    const response = await route.GET(
      get(`?since=${encodeURIComponent(since)}&limit=20`),
      params,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ more: false });
    expect(read).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "p1",
      { since, limit: 20, now: expect.any(Date) },
    );
  });

  it("starts from now without a cursor", async () => {
    await route.GET(get(), params);
    expect(read).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { since: undefined, limit: 100, now: expect.any(Date) },
    );
  });

  it("refuses a cursor it didn't hand out", async () => {
    expect((await route.GET(get("?since=yesterday"), params)).status).toBe(400);
    expect(read).not.toHaveBeenCalled();
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await route.GET(get(), params)).status).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });
});

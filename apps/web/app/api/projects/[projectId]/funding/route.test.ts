// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { RecordRuleBroken } from "@/projectRecord/core";
import * as funding from "@/projectRecord/funding";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * GET /api/projects/:id/funding through its real handler: who may read it and
 * which program it asks for. The packet itself is tested in
 * funding/projectPacket.test.ts and end to end in tests/projectRecord.
 */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");

const read = vi
  .spyOn(funding, "readProjectFunding")
  .mockResolvedValue({ company: [], programs: [], missing: [], next: "" });
const route = await import("./route");

const params = { params: Promise.resolve({ projectId: "p1" }) };
const get = (query = "") =>
  new Request(`https://buffaloprojects.com/api/projects/p1/funding${query}`);

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("GET /api/projects/:id/funding", () => {
  it("reads every open program for the project without a program id", async () => {
    const response = await route.GET(get(), params);
    expect(response.status).toBe(200);
    expect(read).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "p1",
      expect.objectContaining({ programId: undefined, now: expect.any(Date) }),
    );
  });

  it("asks for one program's packet", async () => {
    await route.GET(get("?program=buffalo-angels"), params);
    expect(read).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      expect.objectContaining({ programId: "buffalo-angels" }),
    );
  });

  it("refuses an id that isn't a program's", async () => {
    expect((await route.GET(get("?program=Not%20One"), params)).status).toBe(
      400,
    );
    expect(read).not.toHaveBeenCalled();
  });

  it("says a closed program is closed", async () => {
    read.mockRejectedValueOnce(
      new RecordRuleBroken("not-found", "buffalo-angels isn't open today."),
    );
    expect(
      (await route.GET(get("?program=buffalo-angels"), params)).status,
    ).toBe(404);
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await route.GET(get(), params)).status).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });
});

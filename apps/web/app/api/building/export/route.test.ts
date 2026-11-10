// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as privacy from "@/building/privacy";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

stubBuildRouteAccess();
const read = vi
  .spyOn(privacy, "readBuildExport")
  .mockResolvedValue({ section: "cycles", records: [], nextCursor: null });
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/building/export";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/export", () => {
  it("defaults to the cycles section without a cursor", async () => {
    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ section: "cycles" });
    expect(read).toHaveBeenCalledWith("builder-1", "cycles", null);
  });

  it("passes an explicit section and continuation", async () => {
    await GET(new Request(`${url}?section=asks&cursor=ask-9`));
    expect(read).toHaveBeenCalledWith("builder-1", "asks", "ask-9");
  });

  it("rejects unsupported sections and malformed cursors", async () => {
    expect((await GET(new Request(`${url}?section=secrets`))).status).toBe(400);
    expect((await GET(new Request(`${url}?cursor=not%20valid`))).status).toBe(
      400,
    );
    expect(read).not.toHaveBeenCalled();
  });
});

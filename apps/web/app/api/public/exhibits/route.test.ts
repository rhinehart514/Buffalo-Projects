// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as exhibits from "@/exhibits/service";
import * as rateLimit from "@/lib/http/requestRateLimit";

const limit = vi
  .spyOn(rateLimit, "enforceApiRateLimit")
  .mockResolvedValue({ allowed: true });
const get = vi.spyOn(exhibits, "getPublicExhibit").mockResolvedValue(null);
const list = vi
  .spyOn(exhibits, "listPublicExhibits")
  .mockResolvedValue({ exhibits: [], nextCursor: null });
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/public/exhibits";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/public/exhibits", () => {
  it("returns the limiter response or a default 429", async () => {
    const limited = Response.json({ error: "slow down" }, { status: 429 });
    limit.mockResolvedValueOnce({ allowed: false, response: limited });
    expect(await GET(new Request(url))).toBe(limited);
    limit.mockResolvedValueOnce({ allowed: false });
    expect((await GET(new Request(url))).status).toBe(429);
  });

  it("rejects malformed identifiers and cursors", async () => {
    expect((await GET(new Request(`${url}?id=bad%20id`))).status).toBe(400);
    expect((await GET(new Request(`${url}?cursor=bad%20cursor`))).status).toBe(
      400,
    );
    expect(get).not.toHaveBeenCalled();
  });

  it("reads one exhibit by id, returning 404 when it is not public", async () => {
    expect((await GET(new Request(`${url}?id=exhibit-1`))).status).toBe(404);
    get.mockResolvedValueOnce({ id: "exhibit-1" });
    const found = await GET(new Request(`${url}?id=exhibit-1`));
    await expect(found.json()).resolves.toEqual({
      exhibit: { id: "exhibit-1" },
    });
  });

  it("lists exhibits with the science fair filter, and reports outages", async () => {
    const listed = await GET(
      new Request(`${url}?cursor=exhibit-2&scienceFair=true`),
    );
    expect(listed.status).toBe(200);
    expect(list).toHaveBeenCalledWith("exhibit-2", true);
    await GET(new Request(url));
    expect(list).toHaveBeenLastCalledWith(null, false);

    get.mockRejectedValueOnce(new Error("firestore down"));
    expect((await GET(new Request(`${url}?id=exhibit-1`))).status).toBe(503);
  });
});

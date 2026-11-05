// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as rateLimit from "@/lib/http/requestRateLimit";
import * as production from "@/weeklyProduction/service";

const limit = vi
  .spyOn(rateLimit, "enforceApiRateLimit")
  .mockResolvedValue({ allowed: true });
const get = vi.spyOn(production, "getPublicOutput").mockResolvedValue(null);
const list = vi
  .spyOn(production, "listPublicOutputs")
  .mockResolvedValue({ outputs: [], nextCursor: null });
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/public/production";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/public/production", () => {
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
    expect(list).not.toHaveBeenCalled();
  });

  it("reads one output by id, returning 404 when it is not public", async () => {
    expect((await GET(new Request(`${url}?id=output-1`))).status).toBe(404);
    get.mockResolvedValueOnce({ id: "output-1" });
    const found = await GET(new Request(`${url}?id=output-1`));
    await expect(found.json()).resolves.toEqual({ output: { id: "output-1" } });
  });

  it("lists outputs from the cursor, and reports outages", async () => {
    const listed = await GET(new Request(`${url}?cursor=output-2`));
    expect(listed.status).toBe(200);
    expect(list).toHaveBeenCalledWith("output-2");

    list.mockRejectedValueOnce(new Error("firestore down"));
    expect((await GET(new Request(url))).status).toBe(503);
  });
});

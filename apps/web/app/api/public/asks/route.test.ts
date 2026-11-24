// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as rateLimit from "@/lib/http/requestRateLimit";
import * as asks from "@/projectAsks/service";

const limit = vi
  .spyOn(rateLimit, "enforceApiRateLimit")
  .mockResolvedValue({ allowed: true });
const get = vi.spyOn(asks, "getPublicAsk").mockResolvedValue(null);
const list = vi
  .spyOn(asks, "listPublicAsks")
  .mockResolvedValue({ asks: [], nextCursor: null });
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/public/asks";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/public/asks", () => {
  it("returns the limiter response or a default 429", async () => {
    const limited = Response.json({ error: "slow down" }, { status: 429 });
    limit.mockResolvedValueOnce({ allowed: false, response: limited });
    expect(await GET(new Request(url))).toBe(limited);
    limit.mockResolvedValueOnce({ allowed: false });
    expect((await GET(new Request(url))).status).toBe(429);
  });

  it("rejects malformed identifiers, cursors and long queries", async () => {
    expect((await GET(new Request(`${url}?id=bad%20id`))).status).toBe(400);
    expect((await GET(new Request(`${url}?cursor=bad%20cursor`))).status).toBe(
      400,
    );
    expect(
      (await GET(new Request(`${url}?query=${"a".repeat(121)}`))).status,
    ).toBe(400);
    expect(list).not.toHaveBeenCalled();
  });

  it("reads one ask by id, returning 404 when it is not public", async () => {
    expect((await GET(new Request(`${url}?id=ask-1`))).status).toBe(404);
    get.mockResolvedValueOnce({ id: "ask-1" });
    const found = await GET(new Request(`${url}?id=ask-1`));
    expect(found.status).toBe(200);
    await expect(found.json()).resolves.toEqual({ ask: { id: "ask-1" } });
  });

  it("lists asks with the cursor and query, and reports outages", async () => {
    const listed = await GET(new Request(`${url}?cursor=ask-2&query=robotics`));
    await expect(listed.json()).resolves.toEqual({
      asks: [],
      nextCursor: null,
    });
    expect(list).toHaveBeenCalledWith("ask-2", "robotics", "open");

    await GET(new Request(`${url}?status=all`));
    expect(list).toHaveBeenLastCalledWith(null, "", "all");
    expect((await GET(new Request(`${url}?status=resolved`))).status).toBe(400);

    list.mockRejectedValueOnce(new Error("firestore down"));
    expect((await GET(new Request(url))).status).toBe(503);
  });
});

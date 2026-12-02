import { describe, expect, it, vi } from "vitest";

import { createQuickFindHandler, type QuickFindResponse } from "./handler";

import type { PublicMapItem } from "@/map/types";

const ITEMS: PublicMapItem[] = [
  {
    id: "event-1",
    kind: "event",
    objectType: "event",
    title: "Founders Breakfast",
    organization: "Host",
    summary: "",
    locationLabel: "Buffalo",
    facts: [],
    sourceName: "Source",
    sourceUrl: null,
    detailPath: "/events/founders-breakfast",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Current",
    geometry: null,
  },
];

function handler(allowed = true) {
  const getItems = vi.fn(async () => ITEMS);
  const handle = createQuickFindHandler({
    rateLimit: async () =>
      allowed
        ? { allowed: true }
        : { allowed: false, response: new Response("slow", { status: 429 }) },
    getItems,
  });
  return { handle, getItems };
}

const request = (query: string) =>
  new Request(`https://buffaloprojects.com/api/search${query}`);

describe("GET /api/search", () => {
  it("returns matches grouped by noun", async () => {
    const { handle } = handler();
    const response = await handle(request("?q=fbreak"));
    expect(response.status).toBe(200);
    const body = (await response.json()) as QuickFindResponse;
    expect(body.events.map((hit) => hit.href)).toEqual([
      "/events/founders-breakfast",
    ]);
    expect(body.jobs).toEqual([]);
    expect(response.headers.get("cache-control")).toContain("s-maxage=60");
  });

  it("rejects a missing, blank or overlong query before reading", async () => {
    const { handle, getItems } = handler();
    for (const query of ["", "?q=", "?q=%20%20", `?q=${"a".repeat(81)}`]) {
      expect((await handle(request(query))).status).toBe(400);
    }
    expect(getItems).not.toHaveBeenCalled();
  });

  it("answers a limited caller with the limiter's response", async () => {
    const { handle, getItems } = handler(false);
    expect((await handle(request("?q=x"))).status).toBe(429);
    expect(getItems).not.toHaveBeenCalled();
  });
});

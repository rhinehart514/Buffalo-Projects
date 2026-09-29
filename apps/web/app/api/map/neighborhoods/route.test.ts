import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const featureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { nbhdname: "Allentown", sqmiles: "0.4", objectid_1: "7" },
      geometry: {
        type: "MultiPolygon",
        coordinates: [[[[-78.89537545449, 42.948193673017]]]],
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/map/neighborhoods", () => {
  it("returns the labeled, rounded collection with cache provenance", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(featureCollection), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { nbhdname: "Allentown" },
          geometry: {
            type: "MultiPolygon",
            coordinates: [[[[-78.89538, 42.94819]]]],
          },
        },
      ],
    });
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    );
    expect(response.headers.get("x-data-source")).toBe("Open Data Buffalo");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://data.buffalony.gov/resource/ekfg-mtu8.geojson?$limit=100",
      { next: { revalidate: 86_400 } },
    );
  });

  it.each([
    ["an upstream error", new Response("", { status: 503 })],
    [
      "a malformed collection",
      new Response(JSON.stringify({}), { status: 200 }),
    ],
    ["a null payload", new Response(JSON.stringify(null), { status: 200 })],
  ])("returns an empty collection for %s", async (_reason, upstream) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(upstream));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      type: "FeatureCollection",
      features: [],
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns an empty collection when the upstream request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      type: "FeatureCollection",
      features: [],
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getAddress } from "./address/route";
import { GET as getArts } from "./arts/route";

import {
  BUFFALO_LICENSES,
  BUFFALO_PERMITS,
  BUFFALO_ZONING,
} from "@/publicRecords/sources";

/** The city and the state, answering with invented rows unless one is down. */
function sources(down: (url: string) => boolean = () => false) {
  vi.stubGlobal("fetch", async (input: string) => {
    if (down(input)) {
      return new Response("", { status: 500 });
    }
    if (input.includes("/api/views/")) {
      return Response.json({ rowsUpdatedAt: 1_790_000_000 });
    }
    if (input.includes(BUFFALO_ZONING.id)) {
      return Response.json([
        { street: "DELAWARE", hsenofr: "341", gcode: "N-1C", sbl: "1" },
      ]);
    }
    if (input.includes("data.ny.gov")) {
      return Response.json([
        {
          grant_year: "2025",
          grantee: "Elm Dance Company",
          county: "Erie",
          grant_amount: "10000",
        },
      ]);
    }
    return Response.json([]);
  });
}

const address = (query: string) =>
  getAddress(
    new Request(`https://buffaloprojects.com/api/records/address${query}`),
  );
const arts = (query = "") =>
  getArts(new Request(`https://buffaloprojects.com/api/records/arts${query}`));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/records/address", () => {
  it("answers an address and lets a cache keep the answer", async () => {
    sources();
    const response = await address("?address=341%20Delaware%20Ave&limit=5");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=300");
    const body = await response.json();
    expect(body.address).toMatchObject({
      status: "matched",
      address: "341 Delaware",
      zoning: [{ zone: "N-1C" }],
    });
    expect(body.coverage.area).toBe("City of Buffalo");
  });

  it("answers what it has when one source is down, and keeps it out of caches", async () => {
    sources((url) => url.includes(BUFFALO_PERMITS.id));
    const response = await address("?address=341%20Delaware%20Ave");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json()).address.permits).toBeNull();
  });

  it("answers 503, with the reason, when nothing replied", async () => {
    sources((url) => url.includes(BUFFALO_LICENSES.id));
    const response = await address("?trade=restaurant");
    expect(response.status).toBe(503);
    expect((await response.json()).trade.status).toBe("unavailable");
  });

  it("names the parameter it rejects", async () => {
    sources();
    const empty = await address("");
    expect(empty.status).toBe(400);
    expect((await empty.json()).error).toContain("Pass an address, a trade");
    const owner = await address("?owner=doe");
    expect(owner.status).toBe(400);
    expect((await owner.json()).error).toBe("Unknown parameter: owner");
  });
});

describe("GET /api/records/arts", () => {
  it("searches past grants", async () => {
    sources();
    const response = await arts("?query=dance&sinceYear=2020&forArtists=false");
    expect(response.status).toBe(200);
    expect((await response.json()).total).toBe(1);
  });

  it("answers 503 when the state does not", async () => {
    sources(() => true);
    const response = await arts();
    expect(response.status).toBe(503);
    expect((await response.json()).coverage.source.ok).toBe(false);
  });

  it("rejects a county outside Western New York", async () => {
    sources();
    const response = await arts("?county=Kings");
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/^county: /u);
  });
});

import { describe, expect, it } from "vitest";

import { GET } from "./route";

import { searchSellingPlaces } from "@/selling/search";

const request = (query = "") =>
  GET(new Request(`https://buffaloprojects.com/api/places-to-sell${query}`));

describe("GET /api/places-to-sell", () => {
  it("answers exactly as the tool does", async () => {
    const response = await request(
      "?q=handmade&makes=crafts&kind=market&town=Buffalo&limit=3&via=chatgpt",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("public");
    const expected = await searchSellingPlaces({
      query: "handmade",
      makes: "crafts",
      kind: "market",
      town: "Buffalo",
      limit: 3,
    });
    // As JSON: what was left out is absent, not undefined.
    expect(await response.json()).toEqual(JSON.parse(JSON.stringify(expected)));
  });

  it("loads one place, or null", async () => {
    const response = await request("?placeId=no-such-place");
    expect(await response.json()).toMatchObject({ place: null, total: 0 });
  });

  it.each([
    ["?city=Buffalo", /^Unknown parameter: city$/u],
    ["?limit=", /^limit: /u],
    ["?kind=bakery", /^kind: /u],
  ])("refuses %s and says why", async (query, message) => {
    const response = await request(query);
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json()).error).toMatch(message);
  });
});

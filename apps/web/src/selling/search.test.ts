import { describe, expect, it } from "vitest";

import { searchSellingPlaces, type SellingSearchInput } from "./search";
import {
  pageSource,
  testAnswer,
  testFact,
  testPlace,
  toldSource,
} from "./testPlaces";

const TODAY = "2026-12-25";
const places = [
  testPlace({
    answers: [testAnswer({ deadline: "2027-01-31" })],
    facts: [
      testFact({
        text: "Handmade jewelry and candles.",
        source: pageSource("We sell handmade jewelry and candles."),
      }),
    ],
  }),
  testPlace({
    id: "birch-kitchen",
    name: "Birch Kitchen",
    kind: "kitchen",
    towns: ["Lockport"],
    makes: ["food"],
  }),
  testPlace({
    id: "cedar-shop",
    name: "Cedar Shop",
    kind: "shop",
    towns: ["East Aurora"],
    makes: [],
    facts: [
      testFact({
        field: "cost",
        text: "$100 for the 2025 season.",
        season: { label: "the 2025 season", until: "2025-12-31" },
        source: pageSource("A shelf is $100 for the 2025 season."),
      }),
    ],
  }),
];

const search = (input: SellingSearchInput) =>
  searchSellingPlaces(input, { today: TODAY, places });
const ids = async (input: SellingSearchInput) =>
  (await search(input)).places.map((place) => place.id);

describe("finding a place to sell", () => {
  it("narrows by kind, town, what you make, status and words", async () => {
    expect(await ids({})).toHaveLength(3);
    expect(await ids({ kind: "kitchen" })).toEqual(["birch-kitchen"]);
    expect(await ids({ town: "lockport, NY" })).toEqual(["birch-kitchen"]);
    expect(await ids({ makes: "crafts" })).toEqual(["maple-market"]);
    expect(await ids({ status: "taking" })).toEqual(["maple-market"]);
    expect(await ids({ query: "candle" })).toEqual(["maple-market"]);
  });

  it("counts every match and returns only as many as asked", async () => {
    const found = await search({ limit: 1 });
    expect(found.places).toHaveLength(1);
    expect(found).toMatchObject({ total: 3, checkedAt: "2026-12-20" });
  });

  it("says how many more don't say what they take", async () => {
    expect(await search({ makes: "food" })).toMatchObject({
      total: 1,
      makesNotStated: 1,
    });
    expect((await search({})).makesNotStated).toBeNull();
  });

  it("offers other towns, and says so", async () => {
    const found = await search({ makes: "food", town: "Buffalo" });
    expect(found.places.map((place) => place.id)).toEqual(["birch-kitchen"]);
    expect(found.relaxed).toMatchObject({ droppedTown: "Buffalo" });
    expect(found.relaxed?.note).toContain("other towns");
  });

  it("drops the words nothing matches, and says so", async () => {
    const found = await search({ query: "jewelry zeppelin" });
    expect(found.places.map((place) => place.id)).toEqual(["maple-market"]);
    expect(found.relaxed).toMatchObject({ keptWords: "jewelry" });
  });

  it("loads one place by its id or page, or null", async () => {
    const byUrl = await search({
      placeId: "https://buffaloprojects.com/places-to-sell/maple-market?via=x",
    });
    expect(byUrl.place).toMatchObject({
      id: "maple-market",
      status: "taking",
      deadline: "2027-01-31",
    });
    expect((await search({ placeId: "nowhere" })).place).toBeNull();
  });

  it("keeps an old season apart from today's facts", async () => {
    const { place } = await search({ placeId: "cedar-shop" });
    expect(place).toMatchObject({
      status: "doesnt-say",
      statusSource: null,
      facts: [],
      earlier: [{ about: "About the 2025 season" }],
      askThem: [{ value: "(716) 555-0100" }],
    });
  });

  it("carries the day and words when a place told us", async () => {
    const source = toldSource("We're full until spring.", "2026-12-20");
    const { place } = await searchSellingPlaces(
      { placeId: "maple-market" },
      {
        today: TODAY,
        places: [
          testPlace({ answers: [testAnswer({ status: "not-now", source })] }),
        ],
      },
    );
    expect(place).toMatchObject({ status: "not-now", statusSource: source });
  });

  it("refuses an input it doesn't have", async () => {
    await expect(
      // @ts-expect-error -- an input that doesn't exist
      searchSellingPlaces({ city: "Buffalo" }),
    ).rejects.toThrow();
  });
});

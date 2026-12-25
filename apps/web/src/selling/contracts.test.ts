import { describe, expect, it } from "vitest";

import {
  sellingAnswerSchema,
  sellingCatalogSchema,
  sellingContactSchema,
  sellingFactSchema,
  sellingPlaceSchema,
  sellingSourceSchema,
  yearsNamed,
} from "./contracts";
import {
  pageSource,
  testAnswer,
  testFact,
  testPlace,
  toldSource,
} from "./testPlaces";

describe("what a place told us", () => {
  it("keeps the day, how, the words and the role, and no name field", () => {
    const told = toldSource(
      "We have two tables left for spring.",
      "2026-12-03",
    );
    expect(sellingSourceSchema.parse(told)).toEqual(told);
    expect(
      sellingSourceSchema.safeParse({ ...told, name: "Somebody" }).success,
    ).toBe(false);
    expect(
      sellingSourceSchema.safeParse({ ...told, role: "Somebody" }).success,
    ).toBe(false);
  });

  it.each([
    "Write to somebody@market.example about it.",
    "Call me back at 716-555-0100 tomorrow.",
    "Call me back at (716) 555 0100 tomorrow.",
    "Ask for Ms. Maple at the front desk.",
  ])("refuses words that identify a person: %s", (words) => {
    expect(
      sellingSourceSchema.safeParse(toldSource(words, "2026-12-03")).success,
    ).toBe(false);
  });
});

describe("words that name a year", () => {
  it("reads the ways pages write one", () => {
    expect(yearsNamed("the 2026-27 season")).toEqual([2026, 2027]);
    expect(yearsNamed("return by 1/31/27")).toEqual([2027]);
    expect(yearsNamed("Summer 2025")).toEqual([2025]);
    expect(yearsNamed("$20 a table, 10 to 2")).toEqual([]);
  });

  it("must stop counting by the end of that year", () => {
    const source = pageSource("Applications for 2025 vendors are open.");
    expect(sellingAnswerSchema.safeParse(testAnswer({ source })).success).toBe(
      false,
    );
    expect(
      sellingAnswerSchema.safeParse(
        testAnswer({
          source,
          season: { label: "the 2025 season", until: "2026-06-30" },
        }),
      ).success,
    ).toBe(false);
    expect(
      sellingAnswerSchema.safeParse(
        testAnswer({
          source,
          season: { label: "the 2025 season", until: "2025-10-31" },
        }),
      ).success,
    ).toBe(true);
    expect(sellingFactSchema.safeParse(testFact({ source })).success).toBe(
      false,
    );
  });

  it("counts a stated deadline as the end", () => {
    expect(
      sellingAnswerSchema.safeParse(
        testAnswer({
          deadline: "2027-01-31",
          source: pageSource("Return the form by 1/31/27."),
        }),
      ).success,
    ).toBe(true);
  });
});

describe("an answer's dates", () => {
  it.each([
    ["an opening day on one taking now", { opensAt: "2027-01-05" }],
    [
      "a deadline on one taking nobody",
      { status: "not-now", deadline: "2027-01-05" },
    ],
    [
      "opening after its deadline",
      { status: "later", opensAt: "2027-02-01", deadline: "2027-01-05" },
    ],
  ])("refuses %s", (_name, over) => {
    expect(
      sellingAnswerSchema.safeParse({ ...testAnswer(), ...over }).success,
    ).toBe(false);
  });
});

describe("a place", () => {
  const place = testPlace();

  it.each([
    ["an apply link we don't quote", { applyUrl: "https://other.example/" }],
    ["an http link", { applyUrl: "http://market.example/vendors" }],
    [
      "what it takes without its words",
      { facts: [testFact({ field: "how" })] },
    ],
    [
      "nothing but what it told us",
      {
        applyUrl: null,
        facts: [
          testFact({
            source: toldSource("Handmade goods only.", "2026-12-03"),
          }),
        ],
      },
    ],
    ["the same town twice", { towns: ["Buffalo", "Buffalo"] }],
    ["a field we don't have", { recommended: true }],
  ])("refuses %s", (_name, over) => {
    expect(sellingPlaceSchema.safeParse({ ...place, ...over }).success).toBe(
      false,
    );
  });

  it("lists each id once", () => {
    expect(sellingCatalogSchema.safeParse([place]).success).toBe(true);
    expect(sellingCatalogSchema.safeParse([place, place]).success).toBe(false);
  });

  it("writes every phone one way", () => {
    const phone = { ...place.contacts[0], value: "716.555.0100" };
    expect(sellingContactSchema.safeParse(place.contacts[0]).success).toBe(
      true,
    );
    expect(sellingContactSchema.safeParse(phone).success).toBe(false);
  });
});

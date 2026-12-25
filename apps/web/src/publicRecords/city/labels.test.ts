import { describe, expect, it } from "vitest";

import {
  matchLicenseTypes,
  permitType,
  reviewResult,
  zoneName,
} from "./labels";

const TYPES = [
  "Bakers and Confectioners",
  "Food Store",
  "Restaurant",
  "Restaurant - Take Out",
  "Second Hand Dealer",
  "Short Term Rental",
  "Used Car Dealer",
];

describe("the city's codes in plain words", () => {
  it("names what it knows and leaves the rest as the city wrote it", () => {
    expect(zoneName("N-1C")).toBe("Mixed-Use Core");
    expect(zoneName("X-9")).toBeNull();
    expect(permitType("GC")).toBe("General construction");
    expect(permitType("ROOF")).toBe("Roof");
    expect(reviewResult("APPCOND")).toBe("Approved with conditions");
  });
});

describe("matching a trade to license types", () => {
  it.each([
    ["restaurant", ["Restaurant", "Restaurant - Take Out"]],
    ["restaraunt", ["Restaurant", "Restaurant - Take Out"]],
    ["opening a take-out restaurant", ["Restaurant - Take Out"]],
    ["airbnb", ["Short Term Rental"]],
    ["bakery", ["Bakers and Confectioners"]],
    ["corner store", ["Food Store"]],
    ["used cars", ["Used Car Dealer"]],
    ["vintage shop", ["Second Hand Dealer"]],
  ])("reads %s", (trade, types) => {
    expect(matchLicenseTypes(trade, TYPES)).toEqual(types);
  });

  it("matches nothing rather than something close", () => {
    expect(matchLicenseTypes("barber shop", TYPES)).toEqual([]);
    expect(matchLicenseTypes("'; drop", TYPES)).toEqual([]);
  });
});

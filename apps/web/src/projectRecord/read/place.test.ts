import { describe, expect, it } from "vitest";

import { isWnyLocation } from "./place";

describe("a GitHub place in WNY", () => {
  it.each([
    "Buffalo, NY",
    "buffalo",
    "Western New York",
    "WNY",
    "Niagara Falls, New York",
    "Amherst, NY",
    "Wyoming County, NY",
    "Erie County",
  ])("counts %s", (place) => {
    expect(isWnyLocation(place)).toBe(true);
  });

  it.each([
    "",
    null,
    "Rochester, NY",
    "Erie, PA",
    "Buffalo, WY",
    "Hamburg",
    "Hamburg, Germany",
    "Amherst, MA",
    "Niagara Falls, Ontario",
    "New Orleans",
    "Wyoming",
    "Grand Island, Nebraska",
  ])("claims nothing for %s", (place) => {
    expect(isWnyLocation(place)).toBe(false);
  });
});

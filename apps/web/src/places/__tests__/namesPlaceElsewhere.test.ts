import { describe, expect, it } from "vitest";

import { namesPlaceElsewhere } from "../geography";

describe("namesPlaceElsewhere", () => {
  it.each([
    "Texas",
    "Warren, PA",
    "Albany, NY",
    "Saratoga Springs, NY or Albany, NY",
  ])("%s is elsewhere", (text) => {
    expect(namesPlaceElsewhere(text)).toBe(true);
  });

  it.each([
    "Buffalo, NY",
    "Falconer, NY; Dunkirk, NY; Warren, PA",
    "Buffalo, NY or Rochester, NY",
    "Main campus",
    "New York",
    "",
  ])("%s is not plainly elsewhere", (text) => {
    expect(namesPlaceElsewhere(text)).toBe(false);
  });
});

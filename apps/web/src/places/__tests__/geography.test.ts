import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  isOutsideNewYork,
  isWnyLocationText,
  mayBeWnyListing,
} from "@/places/geography";

describe("WNY geography", () => {
  it("recognizes WNY places in free text", () => {
    expect(isWnyLocationText("Getzville, NY")).toBe(true);
    expect(isWnyLocationText("Pikesville, MD")).toBe(false);
  });

  it("does not count a WNY town name placed in another state", () => {
    expect(isWnyLocationText("Akron OH 44308")).toBe(false);
    expect(isOutsideNewYork("Lancaster PA")).toBe(true);
    expect(isWnyLocationText("Jamestown NY 14701")).toBe(true);
    expect(isWnyLocationText("Jamestown ND")).toBe(false);
    expect(isWnyLocationText("Akron, OH")).toBe(false);
    expect(isWnyLocationText("Kenmore, WA")).toBe(false);
    expect(isWnyLocationText("Akron, NY")).toBe(true);
    expect(isWnyLocationText("Carmel, IN, USA; Buffalo, NY, USA")).toBe(true);
    expect(isOutsideNewYork("Lancaster, PA; Lancaster, PA")).toBe(true);
    expect(isOutsideNewYork("Lancaster, PA; Buffalo, NY")).toBe(false);
    expect(isOutsideNewYork("Hospital")).toBe(false);
  });

  it("keeps unresolved listings in scope for the detail page to decide", () => {
    expect(mayBeWnyListing("7 Locations")).toBe(true);
    expect(mayBeWnyListing(null)).toBe(true);
    expect(mayBeWnyListing("Buffalo, NY")).toBe(true);
    expect(mayBeWnyListing("Manchester, NH")).toBe(false);
  });
});

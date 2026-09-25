import { describe, expect, it } from "vitest";

import { isWnyLocationText, mayBeWnyListing } from "../geography";

describe("WNY geography", () => {
  it("recognizes WNY places in free text", () => {
    expect(isWnyLocationText("Getzville, NY")).toBe(true);
    expect(isWnyLocationText("Pikesville, MD")).toBe(false);
  });

  it("keeps unresolved listings in scope for the detail page to decide", () => {
    expect(mayBeWnyListing("7 Locations")).toBe(true);
    expect(mayBeWnyListing(null)).toBe(true);
    expect(mayBeWnyListing("Buffalo, NY")).toBe(true);
    expect(mayBeWnyListing("Manchester, NH")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { collectionHoldsIndex } from "./jobHistoryLedger";

describe("collectionHoldsIndex", () => {
  it("keeps any page at or above the minimum", () => {
    expect(collectionHoldsIndex("location", "buffalo", 3, 3)).toBe(true);
  });

  it("never holds a page with no openings", () => {
    expect(collectionHoldsIndex("employer", "m-and-t-bank", 0, 3)).toBe(false);
  });

  it("does not hold town pages, which the history cannot place", () => {
    expect(collectionHoldsIndex("location", "buffalo", 2, 3)).toBe(false);
  });

  it("holds an employer that reached the minimum in the last two weeks", () => {
    // M&T lists hundreds of openings in the committed history.
    expect(collectionHoldsIndex("employer", "m-and-t-bank", 1, 3)).toBe(true);
  });

  it("does not hold an employer the history never saw", () => {
    expect(collectionHoldsIndex("employer", "no-such-employer", 1, 3)).toBe(
      false,
    );
  });
});

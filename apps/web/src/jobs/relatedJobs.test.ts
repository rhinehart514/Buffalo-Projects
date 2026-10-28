import { describe, expect, it } from "vitest";

import { nextInRing } from "./relatedJobs";

const id = (value: string) => value;

describe("nextInRing", () => {
  it("takes the next items after the current one, wrapping around", () => {
    expect(nextInRing(["a", "b", "c", "d", "e"], id, "d", 3)).toEqual([
      "e",
      "a",
      "b",
    ]);
  });

  it("gives every item the same number of inbound links", () => {
    const items = ["a", "b", "c", "d", "e", "f"];
    const inbound = new Map(items.map((item) => [item, 0]));
    for (const item of items) {
      for (const next of nextInRing(items, id, item, 2)) {
        inbound.set(next, (inbound.get(next) ?? 0) + 1);
      }
    }
    expect([...inbound.values()]).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it("never links an item to itself and ignores duplicates", () => {
    expect(nextInRing(["a", "a", "b"], id, "a", 5)).toEqual(["b"]);
    expect(nextInRing(["a"], id, "a", 5)).toEqual([]);
  });

  it("starts where a missing current item would sort", () => {
    expect(nextInRing(["a", "c", "e"], id, "b", 2)).toEqual(["c", "e"]);
  });
});

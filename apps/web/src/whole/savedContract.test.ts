import { describe, expect, it } from "vitest";

import { empty } from "./model/engine";
import {
  savedStateSchema,
  saveRequestSchema,
  THINGS_MOST,
} from "./savedContract";

const thing = {
  id: "t1",
  said: "hot sauce",
  name: "Hot sauce",
  icon: "Jar",
  track: "make",
  have: [],
  made: "2026-12-18",
};

describe("what one person's list may hold", () => {
  it("takes an empty list and keeps fields a later version adds", () => {
    expect(savedStateSchema.parse(empty())).toEqual(empty());
    expect(
      savedStateSchema.parse({ ...empty(), want: { t1: [] } }),
    ).toHaveProperty("want", { t1: [] });
  });

  it.each([
    ["no list", null],
    ["a list that isn't one", { ...empty(), things: "t1" }],
    [
      "a number that isn't ours",
      { ...empty(), things: [{ ...thing, id: "x" }] },
    ],
    [
      "an unknown kind of thing",
      { ...empty(), things: [{ ...thing, track: "z" }] },
    ],
    ["words without end", { ...empty(), me: { a: "x".repeat(4_001) } }],
    ["a removed list that isn't one", { ...empty(), hid: "p1" }],
    [
      "too many things",
      {
        ...empty(),
        things: Array.from({ length: THINGS_MOST + 1 }, (_, i) => ({
          ...thing,
          id: `t${i}`,
        })),
      },
    ],
  ])("refuses %s", (_, state) => {
    expect(savedStateSchema.safeParse(state).success).toBe(false);
  });

  it("needs the revision it was changed from, and nothing else", () => {
    const state = empty();
    expect(saveRequestSchema.safeParse({ from: 0, state }).success).toBe(true);
    expect(saveRequestSchema.safeParse({ from: -1, state }).success).toBe(
      false,
    );
    expect(saveRequestSchema.safeParse({ state }).success).toBe(false);
    expect(
      saveRequestSchema.safeParse({ from: 0, state, uid: "them" }).success,
    ).toBe(false);
  });
});

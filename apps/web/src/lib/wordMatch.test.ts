import { describe, expect, it } from "vitest";

import { matchesWords } from "./wordMatch";

describe("matchesWords", () => {
  it("needs every query word to start a word in the fields", () => {
    expect(matchesWords(["AI Builders Night"], "ai")).toBe(true);
    expect(matchesWords(["Trailblazers", "Retail Associate"], "ai")).toBe(
      false,
    );
    expect(matchesWords(["Registered Nurse", "Buffalo, NY"], "nurse buf")).toBe(
      true,
    );
    expect(matchesWords(["Registered Nurse"], "nurse amherst")).toBe(false);
  });

  it("ignores case, punctuation, and missing fields", () => {
    expect(matchesWords([null, "M&T Bank", undefined], "t bank")).toBe(true);
    expect(matchesWords(["Albany, NY"], "ny")).toBe(true);
    expect(matchesWords(["Albany"], "ny")).toBe(false);
  });
});

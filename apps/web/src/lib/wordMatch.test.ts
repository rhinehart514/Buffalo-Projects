import { describe, expect, it } from "vitest";

import { closestWords, matchesWords } from "./wordMatch";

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

  it("finds one of a thing asked for in the plural, and no longer word", () => {
    expect(matchesWords(["UB Hackathon"], "hackathons")).toBe(true);
    expect(matchesWords(["Salem"], "sales")).toBe(false);
  });
});

describe("closestWords", () => {
  const titles = ["Rust workshop", "Pottery workshop", "Rust meetup"];
  const count = (query: string) =>
    titles.filter((title) => matchesWords([title], query)).length;

  it("drops filler first, then as few words as it can", async () => {
    expect(await closestWords("a workshop for rust", count)).toEqual({
      kept: "workshop rust",
      dropped: "",
      matching: 1,
    });
    expect(await closestWords("rust workshop downtown", count)).toEqual({
      kept: "rust workshop",
      dropped: "downtown",
      matching: 1,
    });
    expect(await closestWords("rust hackathon", count)).toMatchObject({
      kept: "rust",
      dropped: "hackathon",
    });
    expect(await closestWords("beekeeping", count)).toBeNull();
  });
});

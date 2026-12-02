import { describe, expect, it } from "vitest";

import { fuzzyMatch } from "./fuzzyMatch";

describe("fuzzyMatch", () => {
  it("matches letters in order and rejects letters out of order", () => {
    expect(fuzzyMatch("esr", "Nurse")).toBeNull();
    expect(fuzzyMatch("rnurse", "Registered Nurse")?.indices).toEqual([
      0, 11, 12, 13, 14, 15,
    ]);
  });

  it("lands on word starts over letters inside words", () => {
    expect(fuzzyMatch("ds", "Data Scientist")?.indices).toEqual([0, 5]);
  });

  it("ranks word-start and consecutive matches above scattered ones", () => {
    const query = "dsci";
    const strong = fuzzyMatch(query, "Data Scientist");
    const weak = fuzzyMatch(query, "Industrial Design Specialist");
    expect(strong).not.toBeNull();
    expect(weak).not.toBeNull();
    expect(strong?.score ?? 0).toBeGreaterThan(weak?.score ?? 0);
  });

  it("ranks a prefix above the same word later in the text", () => {
    const first = fuzzyMatch("nurse", "Nurse Practitioner");
    const later = fuzzyMatch("nurse", "Licensed Practical Nurse");
    expect(first?.score ?? 0).toBeGreaterThan(later?.score ?? 0);
  });

  it("rejects letters scattered through the middles of words", () => {
    expect(
      fuzzyMatch("data an", "Code & Coffee [2nd SATURDAY] @ Davis Hall"),
    ).toBeNull();
    expect(fuzzyMatch("soft gineer", "Software Engineer")).not.toBeNull();
  });

  it("ignores case and spaces in the query", () => {
    expect(fuzzyMatch("M T bank", "M&T Bank")?.indices).toEqual([
      0, 2, 4, 5, 6, 7,
    ]);
  });

  it("matches everything with an empty query", () => {
    expect(fuzzyMatch("  ", "Anything")).toEqual({ score: 0, indices: [] });
  });
});

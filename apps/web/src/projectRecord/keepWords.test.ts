import { describe, expect, it } from "vitest";

import { ideaName, isAddress } from "./keepWords";

describe("what was typed into What are you building?", () => {
  it("reads an address or a repository as something to check", () => {
    expect(isAddress("vanknives.com")).toBe(true);
    expect(isAddress("https://github.com/ada/van")).toBe(true);
    expect(isAddress("ada/van")).toBe(true);
  });

  it("keeps an idea in words as an idea", () => {
    expect(isAddress("a mobile knife sharpening van for restaurants")).toBe(
      false,
    );
    expect(isAddress("van.knives for restaurants")).toBe(false);
  });

  it("names an idea by its own first words, never rewritten", () => {
    expect(ideaName("A knife van for restaurants. Weekly stops.")).toBe(
      "A knife van for restaurants",
    );
    const long =
      "a mobile knife sharpening service that drives to every restaurant kitchen in Erie County on a weekly route";
    const name = ideaName(long);
    expect(name.endsWith("…")).toBe(true);
    expect(long.startsWith(name.slice(0, -1))).toBe(true);
    expect(name.length).toBeLessThanOrEqual(81);
  });
});

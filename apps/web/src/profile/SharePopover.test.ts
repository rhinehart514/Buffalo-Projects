import { describe, expect, it } from "vitest";

import { levelsFor } from "./SharePopover";

const words = (levels: ReturnType<typeof levelsFor>) =>
  levels.map((item) => item.word);

describe("levelsFor", () => {
  it("offers all four once public pages are open", () => {
    expect(words(levelsFor("private", true))).toEqual([
      "Private",
      "Team",
      "Link only",
      "Public",
    ]);
  });

  it("holds Public back while public pages are closed", () => {
    expect(words(levelsFor("link", false))).toEqual([
      "Private",
      "Team",
      "Link only",
    ]);
  });

  it("keeps Public on a project already set to it, so it can be left", () => {
    expect(words(levelsFor("public", false))).toContain("Public");
  });
});

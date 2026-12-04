import { describe, expect, it } from "vitest";

import { commitWords, hasCommits } from "./CommitStrip";

const NOW = Date.parse("2026-12-04T15:00:00Z");

describe("a project's commits by day", () => {
  it("is drawn only when the source reports commits", () => {
    expect(hasCommits([])).toBe(false);
    expect(hasCommits([0, 0, 0])).toBe(false);
    expect(hasCommits([0, 3, 0])).toBe(true);
  });

  it("says the total, the window and the last day in words", () => {
    expect(commitWords([1, 0, 2, 0], NOW)).toBe(
      "3 commits in the last 4 days, the last on Dec 3",
    );
    expect(commitWords([0, 0, 0, 1], NOW)).toBe(
      "1 commit in the last 4 days, the last on Dec 4",
    );
  });
});

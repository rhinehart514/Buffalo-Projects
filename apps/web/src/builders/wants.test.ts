import { describe, expect, it } from "vitest";

import { wantsOf, wantsSentence } from "./wants";

describe("what a person wants from Buffalo", () => {
  it("reads only the four words, in our order", () => {
    expect(wantsOf("jobs, Funding,nonsense,build")).toEqual([
      "build",
      "funding",
      "jobs",
    ]);
    expect(wantsOf(["mentors", "mentors"])).toEqual(["mentors"]);
    expect(wantsOf(null)).toEqual([]);
  });

  it("says them in one sentence for an agent", () => {
    expect(wantsSentence([])).toBe("");
    expect(wantsSentence(["build"])).toBe(
      "What I want from Buffalo: building my product.",
    );
    expect(wantsSentence(["build", "funding", "jobs"])).toBe(
      "What I want from Buffalo: building my product, funding and jobs.",
    );
  });
});

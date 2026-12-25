import { describe, expect, it } from "vitest";

import { wantsOf } from "./wants";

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
});

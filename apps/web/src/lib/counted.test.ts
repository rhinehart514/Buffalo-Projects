import { describe, expect, it } from "vitest";

import { counted, noun } from "./counted";

describe("counted", () => {
  it("says one, many and grouped figures", () => {
    expect(counted(1, "opening")).toBe("1 opening");
    expect(counted(0, "opening")).toBe("0 openings");
    expect(counted(1204, "opening")).toBe("1,204 openings");
    expect(counted(2, "person", "people")).toBe("2 people");
  });

  it("gives the noun alone for a count printed elsewhere", () => {
    expect(noun(1, "employer")).toBe("employer");
    expect(noun(3, "employer")).toBe("employers");
  });
});

import { describe, expect, it } from "vitest";

import { listedMatches, sameRole } from "./listedRole";

describe("sameRole", () => {
  it("matches the same title however it is cased or punctuated", () => {
    expect(
      sameRole("CNC Machinist - 2nd Shift", "cnc machinist 2nd shift"),
    ).toBe(true);
    expect(sameRole("R&D Engineer", "R and D engineer")).toBe(true);
  });

  it("matches a shorter title of two or more words inside a longer one", () => {
    expect(sameRole("CNC Machinist", "CNC Machinist, second shift")).toBe(true);
  });

  it("never matches on one shared word", () => {
    expect(sameRole("Engineer", "Controls Engineer")).toBe(false);
    expect(sameRole("Controls Engineer", "Robot Technician")).toBe(false);
    expect(sameRole("", "Robot Technician")).toBe(false);
  });
});

describe("listedMatches", () => {
  it("returns only the listed roles that look like the typed one", () => {
    const roles = [
      { title: "CNC Machinist, second shift", id: "a" },
      { title: "Controls Engineer", id: "b" },
    ];
    expect(
      listedMatches("cnc machinist", roles).map((role) => role.id),
    ).toEqual(["a"]);
  });
});

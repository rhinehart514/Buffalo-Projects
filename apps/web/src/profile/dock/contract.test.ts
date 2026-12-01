import { describe, expect, it } from "vitest";

import { DOCK_ITEMS, keyTarget } from "./contract";

describe("the dock", () => {
  it("has two places, Projects and Team", () => {
    expect(
      DOCK_ITEMS.map((item) => [item.label, item.href, item.hint]),
    ).toEqual([
      ["Projects", "/app", "1"],
      ["Team", "/app/team", "2"],
    ]);
  });

  it("sends 1 to Projects and 2 to Team", () => {
    expect(keyTarget("1")).toEqual({ href: "/app" });
    expect(keyTarget("2")).toEqual({ href: "/app/team" });
    expect(keyTarget("3")).toBeNull();
  });
});

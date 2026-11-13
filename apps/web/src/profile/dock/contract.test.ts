import { describe, expect, it } from "vitest";

import { DOCK_ITEMS, keyTarget } from "./contract";

describe("the dock", () => {
  it("has two places, Projects and Team", () => {
    expect(
      DOCK_ITEMS.map((item) => [item.label, item.href, item.hint]),
    ).toEqual([
      ["Projects", "/app", "1"],
      ["Team", "/app/team", "4"],
    ]);
  });

  it("sends 1 2 3 to the views of Projects and 4 to Team", () => {
    expect(keyTarget("1")).toEqual({ view: "projects", href: "/app" });
    expect(keyTarget("2")).toEqual({
      view: "people",
      href: "/app?view=people",
    });
    expect(keyTarget("3")).toEqual({
      view: "calls",
      href: "/app?view=calls",
    });
    expect(keyTarget("4")).toEqual({ href: "/app/team" });
    expect(keyTarget("5")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { DOCK_ITEMS, keyTarget } from "./contract";

describe("the dock", () => {
  it("has two places, Home and Team", () => {
    expect(
      DOCK_ITEMS.map((item) => [item.label, item.href, item.hint]),
    ).toEqual([
      ["Home", "/app", "1"],
      ["Team", "/app/team", "5"],
    ]);
  });

  it("sends 1–4 to the views of Home and 5 to Team", () => {
    expect(keyTarget("1")).toEqual({ view: "week", href: "/app" });
    expect(keyTarget("2")).toEqual({
      view: "projects",
      href: "/app?view=projects",
    });
    expect(keyTarget("3")).toEqual({
      view: "people",
      href: "/app?view=people",
    });
    expect(keyTarget("4")).toEqual({
      view: "calls",
      href: "/app?view=calls",
    });
    expect(keyTarget("5")).toEqual({ href: "/app/team" });
    expect(keyTarget("6")).toBeNull();
  });
});

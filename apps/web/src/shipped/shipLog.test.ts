import { describe, expect, it } from "vitest";

import {
  groupByWeek,
  linkLabel,
  normalizeLink,
  shipSubmissionSchema,
  shipWeek,
  toShip,
  type Ship,
} from "./shipLog";

const ship = (id: string, week: string, createdAt: string): Ship => ({
  id,
  what: id,
  name: null,
  link: null,
  week,
  createdAt,
});

describe("shipWeek", () => {
  it("keeps a Tuesday ship on that Tuesday", () => {
    expect(shipWeek("2026-10-13")).toBe("2026-10-13");
  });

  it("moves a Wednesday ship to the next Tuesday", () => {
    expect(shipWeek("2026-10-14")).toBe("2026-10-20");
  });

  it("moves a Monday ship to the next day", () => {
    expect(shipWeek("2026-10-19")).toBe("2026-10-20");
  });
});

describe("normalizeLink", () => {
  it("adds https to a bare domain", () => {
    expect(normalizeLink("collegeclassreviews.com")).toBe(
      "https://collegeclassreviews.com/",
    );
  });

  it("rejects non-web schemes and non-hosts", () => {
    expect(normalizeLink("javascript:alert(1)")).toBeNull();
    expect(normalizeLink("not a link")).toBeNull();
    expect(normalizeLink("")).toBeNull();
  });

  it("labels links without the scheme or www", () => {
    expect(linkLabel("https://www.example.com/a/")).toBe("example.com/a");
  });
});

describe("shipSubmissionSchema", () => {
  it("collapses whitespace and requires a real line", () => {
    const parsed = shipSubmissionSchema.parse({ what: "  a   new  site " });
    expect(parsed).toEqual({
      what: "a new site",
      name: "",
      link: "",
      website: "",
    });
    expect(shipSubmissionSchema.safeParse({ what: " " }).success).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(
      shipSubmissionSchema.safeParse({ what: "a site", hidden: false }).success,
    ).toBe(false);
  });
});

describe("toShip", () => {
  it("keeps a visible ship", () => {
    expect(
      toShip("a", {
        what: "x",
        week: "2026-10-13",
        createdAt: "2026-10-13T22:00:00.000Z",
      }),
    ).toMatchObject({ id: "a", name: null, link: null });
  });

  it("drops hidden ships", () => {
    expect(
      toShip("a", {
        what: "x",
        week: "2026-10-13",
        createdAt: "2026-10-13T22:00:00.000Z",
        hidden: true,
      }),
    ).toBeNull();
  });
});

describe("groupByWeek", () => {
  it("puts the newest week and newest ship first", () => {
    const weeks = groupByWeek([
      ship("old", "2026-10-13", "2026-10-13T22:00:00.000Z"),
      ship("next", "2026-10-20", "2026-10-15T12:00:00.000Z"),
      ship("late", "2026-10-13", "2026-10-13T23:00:00.000Z"),
    ]);
    expect(weeks.map(({ week }) => week)).toEqual(["2026-10-20", "2026-10-13"]);
    expect(weeks[1]?.ships.map(({ id }) => id)).toEqual(["late", "old"]);
  });
});

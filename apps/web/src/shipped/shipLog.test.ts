import { describe, expect, it } from "vitest";

import {
  attachFeedback,
  feedbackSubmissionSchema,
  groupByWeek,
  linkLabel,
  normalizeLink,
  shipSubmissionSchema,
  shipWeek,
  toShip,
  withCurrentAuthors,
  type Ship,
} from "./shipLog";

const ship = (id: string, week: string, createdAt: string): Ship => ({
  id,
  what: id,
  ask: null,
  name: null,
  link: null,
  author: null,
  week,
  createdAt,
  feedback: [],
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
      ask: "",
      name: "",
      link: "",
      onProfile: false,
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
    ).toMatchObject({
      id: "a",
      ask: null,
      name: null,
      link: null,
      feedback: [],
    });
  });

  it("shows the author only when the stored ship has a verified owner", () => {
    const base = {
      what: "x",
      week: "2026-10-13",
      createdAt: "2026-10-13T22:00:00.000Z",
    };
    expect(
      toShip("a", {
        ...base,
        name: "typed name",
        ownerId: "uid-1",
        authorHandle: "ada",
        authorName: "Ada Lovelace",
      }),
    ).toMatchObject({
      name: "Ada Lovelace",
      author: { handle: "ada", name: "Ada Lovelace" },
    });
    expect(
      toShip("a", { ...base, authorHandle: "ada", authorName: "Ada" }),
    ).toMatchObject({ author: null });
    expect(
      JSON.stringify(toShip("a", { ...base, ownerId: "uid-1" })),
    ).not.toContain("uid-1");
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

describe("feedback", () => {
  it("hangs replies on their ship, oldest first, and drops strays", () => {
    const reply = (id: string, shipId: string, createdAt: string) => ({
      id,
      shipId,
      text: id,
      name: null,
      createdAt,
    });
    const [withReplies, without] = attachFeedback(
      [
        ship("a", "2026-10-13", "2026-10-13T22:00:00.000Z"),
        ship("b", "2026-10-13", "2026-10-13T22:05:00.000Z"),
      ],
      [
        reply("late", "a", "2026-10-13T23:00:00.000Z"),
        reply("early", "a", "2026-10-13T22:30:00.000Z"),
        reply("stray", "gone", "2026-10-13T22:40:00.000Z"),
      ],
    );
    expect(withReplies?.feedback.map(({ id }) => id)).toEqual([
      "early",
      "late",
    ]);
    expect(without?.feedback).toEqual([]);
  });

  it("only accepts plain ship ids and a real line", () => {
    expect(
      feedbackSubmissionSchema.safeParse({ shipId: "abc123", text: "love it" })
        .success,
    ).toBe(true);
    expect(
      feedbackSubmissionSchema.safeParse({ shipId: "../x", text: "love it" })
        .success,
    ).toBe(false);
    expect(
      feedbackSubmissionSchema.safeParse({ shipId: "abc123", text: " " })
        .success,
    ).toBe(false);
  });
});

describe("withCurrentAuthors", () => {
  const owned: Ship = {
    ...ship("a", "2026-10-13", "2026-10-13T22:00:00.000Z"),
    name: "Ada",
    author: { handle: "old-handle", name: "Ada" },
  };
  const anonymous: Ship = {
    ...ship("b", "2026-10-13", "2026-10-13T23:00:00.000Z"),
    name: "typed name",
  };
  const ownerOf = new Map([["a", "uid-1"]]);

  it("shows the author's current handle while their profile is public", () => {
    const [result] = withCurrentAuthors(
      [owned],
      ownerOf,
      new Map([["uid-1", { handle: "ada", name: "Ada L" }]]),
    );
    expect(result).toMatchObject({
      name: "Ada L",
      author: { handle: "ada", name: "Ada L" },
    });
  });

  it("strips the name and link once the author is no longer public", () => {
    const [result] = withCurrentAuthors([owned], ownerOf, new Map());
    expect(result).toMatchObject({ name: null, author: null });
    expect(JSON.stringify(result)).not.toContain("old-handle");
  });

  it("leaves ships without an owner alone", () => {
    expect(withCurrentAuthors([anonymous], ownerOf, new Map())).toEqual([
      anonymous,
    ]);
  });
});

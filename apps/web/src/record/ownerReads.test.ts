import { describe, expect, it } from "vitest";

import { pageReads } from "./ownerReads";

const NOW = Date.parse("2026-10-31T16:00:00.000Z");
const iso = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

describe("pageReads", () => {
  it("reports nothing for a private page", () => {
    expect(
      pageReads({
        privacy: "private",
        projects: [
          { id: "p", title: "P", privacy: "public", lastActiveAt: iso(2) },
        ],
        nowMs: NOW,
      }).visible,
    ).toBe(false);
  });

  it("reads the freshest public project and ignores private ones", () => {
    const reads = pageReads({
      privacy: "public",
      projects: [
        { id: "a", title: "Quiet", privacy: "public", lastActiveAt: iso(20) },
        { id: "b", title: "Secret", privacy: "private", lastActiveAt: iso(1) },
        {
          id: "c",
          title: "Sealed",
          privacy: "encrypted",
          lastActiveAt: iso(1),
        },
      ],
      nowMs: NOW,
    });
    expect(reads.visible).toBe(true);
    expect(reads.freshness).toMatchObject({
      tone: "recent",
      ago: "2 weeks ago",
    });
    expect(reads.nudges).toEqual([]);
  });

  it("names projects gone quiet, oldest first, at most three", () => {
    const reads = pageReads({
      privacy: "link",
      projects: [
        { id: "a", title: "A", privacy: "public", lastActiveAt: iso(60) },
        { id: "b", title: "B", privacy: "link", lastActiveAt: iso(200) },
        { id: "c", title: "C", privacy: "public", lastActiveAt: iso(90) },
        { id: "d", title: "D", privacy: "public", lastActiveAt: iso(46) },
        { id: "e", title: "E", privacy: "public", lastActiveAt: iso(10) },
      ],
      nowMs: NOW,
    });
    expect(reads.nudges.map((nudge) => nudge.title)).toEqual(["B", "C", "A"]);
    expect(reads.freshness).toMatchObject({ tone: "recent", days: 10 });
  });

  it("has no freshness without a public project or a readable date", () => {
    expect(
      pageReads({ privacy: "public", projects: [], nowMs: NOW }).freshness,
    ).toBeNull();
    expect(
      pageReads({
        privacy: "public",
        projects: [
          { id: "x", title: "X", privacy: "public", lastActiveAt: "nope" },
        ],
        nowMs: NOW,
      }),
    ).toMatchObject({ freshness: null, nudges: [] });
  });
});

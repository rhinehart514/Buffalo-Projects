import { describe, expect, it } from "vitest";

import {
  liveReleases,
  releaseFeedItems,
  RELEASES,
  releasesForAgents,
  type Release,
} from "./releases";

const item = {
  says: "What it does.",
  agents: "What an agent can do.",
  links: [{ label: "Open", href: "/projects" }],
  prs: [443],
};
const sample: Release[] = [
  { date: "2026-12-18", items: [{ ...item, id: "one", title: "One" }] },
  {
    date: "2026-12-21",
    items: [
      { ...item, id: "two", title: "Two" },
      { ...item, id: "three", title: "Three" },
    ],
  },
  { date: "2027-03-02", items: [{ ...item, id: "later", title: "Later" }] },
];

describe("liveReleases", () => {
  it("lists only days dated on or before today, newest first", () => {
    const dates = (today: string) =>
      liveReleases(today, sample).map((release) => release.date);
    expect(dates("2026-12-17")).toEqual([]);
    expect(dates("2026-12-18")).toEqual(["2026-12-18"]);
    expect(dates("2027-03-02")).toEqual([
      "2027-03-02",
      "2026-12-21",
      "2026-12-18",
    ]);
  });
});

describe("the feed", () => {
  it("gives every item its own entry, on the change log", () => {
    expect(
      releaseFeedItems(sample).map(({ id, title, url }) => ({
        id,
        title,
        path: url.replace(/^https?:\/\/[^/]+/u, ""),
      })),
    ).toEqual([
      {
        id: "release:2026-12-18:one",
        title: "One",
        path: "/changelog#2026-12-18-one",
      },
      {
        id: "release:2026-12-21:two",
        title: "Two",
        path: "/changelog#2026-12-21-two",
      },
      {
        id: "release:2026-12-21:three",
        title: "Three",
        path: "/changelog#2026-12-21-three",
      },
      {
        id: "release:2027-03-02:later",
        title: "Later",
        path: "/changelog#2027-03-02-later",
      },
    ]);
  });
});

describe("the release list", () => {
  it("lists a day once, each item with its own id, a link and what an agent can do", () => {
    const days = RELEASES.map((release) => release.date);
    expect(new Set(days).size).toBe(days.length);
    for (const { items } of RELEASES) {
      const ids = items.map((entry) => entry.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
      expect(items.filter((entry) => !entry.agents)).toEqual([]);
      expect(items.filter((entry) => entry.links.length === 0)).toEqual([]);
    }
  });
  it("gives agents absolute links and the code behind each item", () => {
    const items = releasesForAgents("2027-01-01").releases.flatMap(
      (release) => release.items,
    );
    expect(items.some((entry) => entry.prs.length > 0)).toBe(true);
    for (const entry of items) {
      for (const url of [
        ...entry.links.map((link) => link.url),
        ...entry.prs,
      ]) {
        expect(url).toMatch(/^https?:\/\//u);
      }
    }
  });
});

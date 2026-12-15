import { describe, expect, it } from "vitest";

import {
  liveReleases,
  RELEASE_RUN,
  RELEASES,
  releaseFeedItems,
  releasesForAgents,
  type Release,
} from "./releases";

const item = {
  says: "s",
  agents: "a",
  links: [],
  prs: [],
};
const sample: Release[] = [
  { date: "2026-12-15", day: 1, items: [{ ...item, id: "one", title: "One" }] },
  {
    date: "2026-12-16",
    day: 2,
    items: [
      { ...item, id: "two", title: "Two" },
      { ...item, id: "three", title: "Three" },
    ],
  },
];

describe("liveReleases", () => {
  it("lists only days dated on or before today, newest first", () => {
    expect(liveReleases("2026-12-14", sample)).toEqual([]);
    expect(liveReleases("2026-12-15", sample).map((r) => r.day)).toEqual([1]);
    expect(liveReleases("2027-01-01", sample).map((r) => r.day)).toEqual([
      2, 1,
    ]);
  });
  it("gives every item of a day its own feed entry", () => {
    expect(releaseFeedItems(sample).map((entry) => entry.id)).toEqual([
      "release:2026-12-15:one",
      "release:2026-12-16:two",
      "release:2026-12-16:three",
    ]);
  });
});

describe("the release list", () => {
  it("numbers each day from the run's first date and stays inside the run", () => {
    for (const release of RELEASES) {
      const offset =
        (Date.parse(`${release.date}T12:00:00Z`) -
          Date.parse(`${RELEASE_RUN.from}T12:00:00Z`)) /
        86_400_000;
      expect(release.day).toBe(offset + 1);
      expect(release.date <= RELEASE_RUN.to).toBe(true);
      expect(release.items.length).toBeGreaterThan(0);
      for (const entry of release.items) {
        expect(entry.agents.length).toBeGreaterThan(0);
        expect(entry.links.length).toBeGreaterThan(0);
      }
      const ids = release.items.map((entry) => entry.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(new Set(RELEASES.map((r) => r.day)).size).toBe(RELEASES.length);
  });
  it("gives agents absolute links, what they can now do, and the code", () => {
    const read = releasesForAgents("2026-12-15");
    const feeds = read.releases[0]?.items.find((item) => item.id === "feeds");
    expect(feeds?.links[0]?.url).toMatch(/^https:\/\//u);
    expect(feeds?.agents).toMatch(/Subscribes/u);
    expect(feeds?.prs[0]).toMatch(/\/pull\/443$/u);
    const [entry] = releaseFeedItems(liveReleases("2026-12-15"));
    expect(entry?.title).toBe("Day 1 of 18: Start from a sentence or a repo");
    expect(entry?.text).toMatch(/For agents: /u);
  });
});

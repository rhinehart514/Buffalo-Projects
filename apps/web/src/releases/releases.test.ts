import { describe, expect, it } from "vitest";

import {
  liveReleases,
  RELEASE_RUN,
  RELEASES,
  releaseFeedItems,
  releasesForAgents,
  type Release,
} from "./releases";
import { seasonDoorDates } from "./season/handoff";
import { isWeekend } from "@/time/buffaloDate";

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
  it("numbers each weekday from the run's first date and stays inside the run", () => {
    const weekdays = seasonDoorDates().filter(
      (date) => date <= RELEASE_RUN.to && !isWeekend(date),
    );
    expect(weekdays).toHaveLength(RELEASE_RUN.days);
    for (const release of RELEASES) {
      expect(release.day).toBe(weekdays.indexOf(release.date) + 1);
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
    const read = releasesForAgents("2026-12-18");
    const feeds = read.releases[0]?.items.find((item) => item.id === "feeds");
    expect(feeds?.links[0]?.url).toMatch(/^https:\/\//u);
    expect(feeds?.agents).toMatch(/Subscribes/u);
    expect(feeds?.prs[0]).toMatch(/\/pull\/443$/u);
    const [entry] = releaseFeedItems(liveReleases("2026-12-18"));
    expect(entry?.title).toBe("Day 1 of 11: The board");
    expect(entry?.text).toMatch(/For agents: /u);
  });
});

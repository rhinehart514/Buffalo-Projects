import { describe, expect, it } from "vitest";

import type { Release } from "./releases";
import { runDays, welcomeFor } from "./welcome";

const item = {
  id: "a",
  title: "A",
  says: "s",
  agents: "a",
  links: [],
  prs: [],
};
const releases: Release[] = [
  { date: "2026-12-15", day: 1, items: [item] },
  { date: "2026-12-18", day: 4, items: [item] },
];

describe("welcomeFor", () => {
  it("meets a first visit with the sheet on home and Projects only", () => {
    const first = { today: "2026-12-18", seenDay: null, releases };
    expect(welcomeFor({ ...first, path: "/" })?.kind).toBe("sheet");
    expect(welcomeFor({ ...first, path: "/projects" })?.release.day).toBe(4);
    expect(welcomeFor({ ...first, path: "/jobs/some-role" })).toBeNull();
  });
  it("docks one note for a day newer than the last one shown", () => {
    const back = { today: "2026-12-18", path: "/jobs", releases };
    expect(welcomeFor({ ...back, seenDay: 1 })?.kind).toBe("note");
    expect(welcomeFor({ ...back, seenDay: 4 })).toBeNull();
  });
  it("says nothing before the first release or after the run", () => {
    const path = "/";
    expect(
      welcomeFor({ today: "2026-12-14", seenDay: null, path, releases }),
    ).toBeNull();
    expect(
      welcomeFor({ today: "2027-01-02", seenDay: null, path, releases }),
    ).toBeNull();
  });
});

describe("runDays", () => {
  it("runs December 15 to January 1", () => {
    const days = runDays();
    expect(days).toHaveLength(18);
    expect(days[0]).toEqual({ day: 1, date: "2026-12-15", label: 15 });
    expect(days.at(-1)).toEqual({ day: 18, date: "2027-01-01", label: 1 });
  });
});

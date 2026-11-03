import { describe, expect, it } from "vitest";

import { personPulse, type PersonPulseInput } from "./personPulse";

const NOW = Date.parse("2026-10-31T16:00:00.000Z");
const iso = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

const base: PersonPulseInput = {
  builder: {},
  projects: [],
  vouches: [],
  workEntries: [],
  credits: [],
  nowMs: NOW,
};

describe("personPulse", () => {
  it("is empty, not invented, when a person has no public evidence", () => {
    expect(personPulse(base)).toEqual({
      newestAt: null,
      newestKind: null,
      freshness: null,
      people: [],
      organizations: [],
      events: [],
    });
  });

  it("dates the page by its newest public evidence and says what it was", () => {
    const pulse = personPulse({
      ...base,
      projects: [{ id: "p1", title: "PuckTracker", lastActiveAt: iso(40) }],
      workEntries: [
        { id: "w1", title: "Added shot heatmaps", occurredAt: iso(3) },
      ],
    });
    expect(pulse.newestKind).toBe("update");
    expect(pulse.freshness).toMatchObject({ tone: "live", ago: "3 days ago" });
    expect(pulse.events.map((event) => event.label)).toEqual([
      "Posted an update: Added shot heatmaps",
      "Shipped PuckTracker",
    ]);
  });

  it("reports an old record as old", () => {
    const pulse = personPulse({
      ...base,
      projects: [{ id: "p1", title: "Old thing", lastActiveAt: iso(300) }],
    });
    expect(pulse.freshness).toMatchObject({
      tone: "stale",
      ago: "10 months ago",
    });
  });

  it("counts each person and each organization once", () => {
    const pulse = personPulse({
      ...base,
      vouches: [
        {
          id: "v1",
          authorName: "Jordan Reyes",
          authorRole: "Captain",
          completedAt: iso(9),
        },
        {
          id: "v2",
          authorName: "jordan reyes",
          authorRole: null,
          completedAt: iso(2),
        },
        { id: "v3", authorName: null, authorRole: null, completedAt: iso(1) },
        {
          id: "v4",
          authorName: "Pending Pat",
          authorRole: null,
          completedAt: null,
        },
      ],
      credits: [
        {
          id: "c1",
          label: "Built for",
          organizationName: "Broadway Business Hub",
          organizationSlug: "broadway-business-hub",
          projectTitle: "Site",
          creditedAt: iso(12),
        },
        {
          id: "c2",
          label: "Used by",
          organizationName: "Broadway Business Hub",
          organizationSlug: "broadway-business-hub",
          projectTitle: "Tool",
          creditedAt: iso(5),
        },
      ],
    });
    expect(pulse.people).toEqual([{ name: "jordan reyes", role: null }]);
    expect(pulse.organizations).toEqual([
      { name: "Broadway Business Hub", slug: "broadway-business-hub" },
    ]);
  });

  it("folds a week of GitHub commits into one line", () => {
    const pulse = personPulse({
      ...base,
      builder: {
        githubStats: {
          commitActivity: [],
          languages: {},
          totalStars: 0,
          totalForks: 0,
          repoCount: 1,
          topRepos: [],
          releases: [],
          syncedAt: iso(1),
          recentCommits: [
            { message: "a", date: iso(1), repo: "r", sha: "1" },
            { message: "b", date: iso(2), repo: "r", sha: "2" },
            { message: "c", date: iso(30), repo: "r", sha: "3" },
          ],
        },
      },
    });
    expect(pulse.events).toHaveLength(1);
    expect(pulse.events[0]?.label).toBe("Pushed 2 commits to GitHub");
    expect(pulse.newestKind).toBe("github");
  });

  it("ignores future-dated and unreadable evidence and caps the list", () => {
    const pulse = personPulse({
      ...base,
      limit: 2,
      projects: [
        { id: "future", title: "Soon", lastActiveAt: iso(-20) },
        { id: "bad", title: "Bad", lastActiveAt: "nonsense" },
      ],
      workEntries: [1, 2, 3].map((n) => ({
        id: `w${n}`,
        title: `Update ${n}`,
        occurredAt: iso(n),
      })),
    });
    expect(pulse.events.map((event) => event.id)).toEqual([
      "update:w1",
      "update:w2",
    ]);
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { recordView, type RecordFacts } from "./recordView";
import { activityWords, WorkList } from "./WorkList";

const FACTS: RecordFacts = {
  handle: "dan-reyes",
  name: "Dan Reyes",
  oneLiner: null,
  avatarUrl: null,
  privacy: "public",
  profilesOpen: true,
  wants: { kinds: [], terms: {}, shown: false, saidAt: null },
  roles: { list: [], lines: [], shown: false, saidAt: null },
  work: [
    {
      id: "dan/pucktracker",
      kind: "made",
      title: "pucktracker",
      line: "Shot heatmaps for the rink.",
      href: "/b/dan-reyes/pucktracker",
      isPublic: true,
      source: { by: "github" },
      at: null,
      stage: "Live",
      site: "https://pucktracker.example.com",
      activity: {
        commits: 5,
        capped: false,
        byDay: [0, 2, 0, 3],
      },
    },
    {
      id: "dan/rink-model",
      kind: "made",
      title: "rink-model",
      line: null,
      href: null,
      isPublic: true,
      source: { by: "github" },
      at: null,
      activity: { commits: 40, capped: true, byDay: [] },
    },
  ],
  credits: [],
  links: [],
  lastActiveAt: null,
  hiddenProjects: 0,
};

describe("WorkList", () => {
  const view = recordView(FACTS, "visitor");

  it("shows each project's Stage, its own site and its last 30 days", () => {
    render(<WorkList rows={view.work} nowMs={Date.now()} />);
    expect(screen.getByRole("link", { name: "pucktracker" })).toHaveAttribute(
      "href",
      "/b/dan-reyes/pucktracker",
    );
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /pucktracker\.example\.com/u }),
    ).toHaveAttribute("href", "https://pucktracker.example.com");
    expect(
      screen.getByRole("img", {
        name: "5 commits in the last 30 days, on 2 days of 4",
      }),
    ).toBeInTheDocument();
  });

  it("keeps a total without a daily series as a number, never a chart", () => {
    render(<WorkList rows={view.work} nowMs={Date.now()} />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByText("40+")).toBeInTheDocument();
  });

  it("says the count in words", () => {
    expect(activityWords({ commits: 1, capped: false, byDay: [] })).toBe(
      "1 commit in the last 30 days",
    );
  });
});

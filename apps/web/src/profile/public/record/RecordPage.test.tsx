import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RecordPage } from "./RecordPage";
import { recordView, type RecordFacts } from "./recordView";

const FACTS: RecordFacts = {
  handle: "dan-reyes",
  name: "Dan Reyes",
  oneLiner: "Paints walls and builds market stalls.",
  avatarUrl: null,
  privacy: "public",
  profilesOpen: true,
  wants: { kinds: [], terms: {}, shown: false, saidAt: null },
  roles: { list: [], lines: [], shown: false, saidAt: null },
  work: [
    {
      id: "stall",
      kind: "project",
      title: "Market stall",
      line: "A fold-flat stall for the Broadway Market.",
      href: "/b/dan-reyes/market-stall",
      isPublic: true,
      source: { by: "you" },
      at: null,
    },
  ],
  credits: [
    {
      id: "c1",
      part: "Helped make",
      title: "Mural wall",
      href: "/b/maya-chen/mural-wall",
      of: "Maya Chen",
      at: "2026-11-17T13:00:00.000Z",
    },
  ],
  links: [],
  lastActiveAt: null,
  hiddenProjects: 0,
};

describe("RecordPage", () => {
  it("lists what a person made and what they helped make as rows of one section", () => {
    render(
      <RecordPage
        view={recordView(FACTS, "visitor")}
        nowMs={Date.parse("2026-11-25T12:00:00.000Z")}
      />,
    );
    const work = screen.getByRole("region", { name: /^Work/u });
    const rows = within(work).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(
      within(rows[0]!).getByRole("link", { name: "Market stall" }),
    ).toHaveAttribute("href", "/b/dan-reyes/market-stall");
    expect(
      within(rows[1]!).getByRole("link", { name: "Mural wall" }),
    ).toHaveAttribute("href", "/b/maya-chen/mural-wall");
    expect(rows[1]).toHaveTextContent("Maya Chen’s project");
    expect(rows[1]).toHaveTextContent("Helped make");
    expect(rows[1]).toHaveTextContent("Confirmed by Maya Chen");
  });

  it("tells a visitor plainly when a new member has nothing public yet", () => {
    render(
      <RecordPage
        view={recordView({ ...FACTS, work: [], credits: [] }, "visitor")}
        nowMs={Date.parse("2026-11-25T12:00:00.000Z")}
      />,
    );
    const work = screen.getByRole("region", { name: /^Work/u });
    expect(work).toHaveTextContent(
      "Nothing public yet. Work shows here when Dan publishes it.",
    );
  });
});

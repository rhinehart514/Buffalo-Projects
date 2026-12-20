import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SeasonCard } from "./SeasonCard";

import { RELEASES } from "@/releases/releases";

describe("SeasonCard", () => {
  it("arrives sealed, with one way in and a skip to today's door", () => {
    const onView = vi.fn();
    render(<SeasonCard today="2026-12-19" onView={onView} />);
    expect(
      screen.getByRole("heading", { name: /Season.s\s*Launchings/u }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open the card" }));
    expect(onView).toHaveBeenLastCalledWith("spread", null);
    fireEvent.click(
      screen.getByRole("button", {
        name: /Skip to today.s door: Day 1, Fri Dec 18/u,
      }),
    );
    expect(onView).toHaveBeenLastCalledWith("spread", 18);
  });

  it("opens on the calendar: 16 doors, one open, weekends off, the rest sealed", () => {
    render(<SeasonCard today="2026-12-19" view="spread" />);
    expect(
      screen.getByText("Dec 18 – Jan 5 · 1 open, 11 to go"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Door \d+/u })).toHaveLength(
      16,
    );
    expect(
      screen.getByRole("button", {
        name: /^Door 18, .*: open, 8 releases inside/u,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /^Door 19, .*: weekend, no release/u,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Door 23, .*: sealed/u }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Get each door as it opens" }),
    ).toHaveAttribute("href", "/releases/feed.xml");
  });

  it("a live door pulls out its tag: every item, its agent line and its one button", () => {
    render(<SeasonCard today="2026-12-19" view="spread" door={18} />);
    const tag = screen.getByRole("dialog", { name: "The builder release" });
    const items = RELEASES[0]?.items ?? [];
    expect(within(tag).getAllByText(/^Your agent: /u)).toHaveLength(
      items.length,
    );
    expect(
      within(tag).getByRole("link", { name: "Subscribe" }),
    ).toHaveAttribute("href", "/funding/calendar.ics");
    expect(
      within(tag).getByRole("link", { name: "Count me in" }),
    ).toHaveAttribute("href", "/projects");
    expect(
      within(tag).getByRole("button", {
        name: /Next door: Mon 21, opens the day it ships/u,
      }),
    ).toBeInTheDocument();
  });

  it("a sealed door shows no title, only when it opens and a nudge", () => {
    render(<SeasonCard today="2026-12-19" view="spread" door={23} />);
    const popover = screen.getByRole("dialog", {
      name: "Opens the day it ships",
    });
    expect(
      within(popover).getByText(/Wednesday, Dec 23 · still sealed/u),
    ).toBeInTheDocument();
    expect(
      within(popover).getByRole("link", { name: "Nudge me when it opens" }),
    ).toHaveAttribute("href", "/releases/door.ics?date=2026-12-23");
  });

  it("a weekend door says there's no release and when the next one opens", () => {
    render(<SeasonCard today="2026-12-19" view="spread" door={19} />);
    const popover = screen.getByRole("dialog", { name: "Weekends off" });
    expect(
      within(popover).getByText("The next door opens Monday, Dec 21."),
    ).toBeInTheDocument();
  });

  it("the Jan 5 door hints at what's behind it", () => {
    render(<SeasonCard today="2026-12-19" view="spread" door={5} />);
    expect(
      screen.getByRole("dialog", {
        name: /Tue, Jan 5 · Tuesday nights are back/u,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Add to calendar" }),
    ).toHaveAttribute("href", "/releases/door.ics?date=2027-01-05");
  });

  it("Escape closes a door", () => {
    const onView = vi.fn();
    render(
      <SeasonCard today="2026-12-19" view="spread" door={23} onView={onView} />,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onView).toHaveBeenLastCalledWith("spread", null);
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ReleasesView } from "./ReleasesView";

import { RELEASES } from "@/releases/releases";

describe("ReleasesView", () => {
  it("shows the day's items with what agents can do and their links", () => {
    render(<ReleasesView today="2026-12-15" />);
    expect(
      screen.getByRole("heading", {
        name: "Buffalo, a better place to build with your agents",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/today is Day 1 of 18/u)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Funding and events come to you" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("For your agent")).toHaveLength(
      RELEASES[0]?.items.length ?? 0,
    );
    expect(
      screen.getByRole("link", { name: "Funding deadlines calendar" }),
    ).toHaveAttribute("href", "/funding/calendar.ics");
    expect(screen.getByRole("link", { name: /^.443$/u })).toHaveAttribute(
      "href",
      "https://github.com/rhinehart514/Buffalo-Projects/pull/443",
    );
  });
  it("before the run starts, says when Day 1 is and lists nothing", () => {
    render(<ReleasesView today="2026-12-14" />);
    expect(screen.getByText(/Day 1 of 18 is December 15/u)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ReleasesView } from "./ReleasesView";

import { RELEASES } from "@/releases/releases";

describe("ReleasesView", () => {
  it("shows the day's items with what agents can do and their links", () => {
    render(<ReleasesView today="2026-12-15" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Releases" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Day 1 of 18\./u)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Funding deadlines in your calendar",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Your agent: /u)).toHaveLength(
      RELEASES[0]?.items.length ?? 0,
    );
    expect(screen.getByRole("link", { name: "Subscribe" })).toHaveAttribute(
      "href",
      "/funding/calendar.ics",
    );
  });
  it("before the run starts, says when Day 1 is and lists nothing", () => {
    render(<ReleasesView today="2026-12-14" />);
    expect(screen.getByText(/Day 1 of 18 is December 15/u)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });
});

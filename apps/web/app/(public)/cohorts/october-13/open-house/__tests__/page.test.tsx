import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import October13Page from "../../page";
import { PRINT_PATH, SCHEDULE } from "../content";
import OpenHousePage, { metadata } from "../page";

describe("OpenHousePage", () => {
  it("lists the night in order, with machine-readable times", () => {
    render(<OpenHousePage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Open house." }),
    ).toBeInTheDocument();
    const rows = within(
      screen.getByRole("region", { name: "Tonight" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector("time")?.textContent)).toEqual(
      SCHEDULE.map(({ time }) => time),
    );
    expect(
      rows.map((row) => row.querySelector("time")?.getAttribute("dateTime")),
    ).toEqual([
      "2026-10-13T18:00",
      "2026-10-13T18:30",
      "2026-10-13T19:00",
      "2026-10-13T21:00",
    ]);
    expect(screen.getByText(/talk about the space/)).toBeInTheDocument();
  });

  it("shows where to park and how to get there", () => {
    render(<OpenHousePage />);
    const parking = screen.getByRole("region", { name: "Parking" });
    expect(within(parking).getByRole("img")).toHaveAccessibleName(
      /Free street parking runs along Franklin Street/,
    );
    expect(
      within(parking).getByRole("link", { name: "Get directions" }),
    ).toHaveAttribute("href", expect.stringContaining("google.com/maps/dir"));
  });

  it("links the print sheet", () => {
    render(<OpenHousePage />);
    expect(
      screen.getByRole("link", { name: "Print this page (PDF)" }),
    ).toHaveAttribute("href", PRINT_PATH);
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/cohorts/october-13/open-house",
    );
  });

  it("is linked from the October 13 page until the open house ends", () => {
    const link = () =>
      screen.queryByRole("link", {
        name: "Opening night open house: schedule and parking",
      });

    vi.setSystemTime(new Date("2026-10-13T16:00:00Z"));
    const { unmount } = render(<October13Page />);
    expect(link()).toHaveAttribute("href", "/cohorts/october-13/open-house");
    unmount();

    vi.setSystemTime(new Date("2026-10-14T02:00:00Z"));
    render(<October13Page />);
    expect(link()).toBeNull();
    vi.useRealTimers();
  });
});

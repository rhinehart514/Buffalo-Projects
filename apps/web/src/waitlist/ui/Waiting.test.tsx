import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ordinal, WaitingBand, waitingLead } from "./WaitingBand";

describe("the waiting band", () => {
  it("says a place as people say it", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 112].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "101st",
      "112th",
    ]);
    expect(waitingLead(1)).toBe(
      "You’re on the waitlist, and you’re next in line.",
    );
    expect(waitingLead(12)).toBe("You’re on the waitlist, 12th in line.");
    expect(waitingLead(null)).toBe("You’re on the waitlist.");
  });

  it("shows the place only to its person, and both ways to /beta", () => {
    render(<WaitingBand place={12} />);
    expect(
      screen.getByText("You’re on the waitlist, 12th in line."),
    ).toBeVisible();
    expect(screen.getByText(/Only you can see your place\./u)).toBeVisible();
    expect(screen.getByText(/We let people in by hand/u)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Change your answer" }),
    ).toHaveAttribute("href", "/beta");
    expect(
      screen.getByRole("link", { name: "Leave the list" }),
    ).toHaveAttribute("href", "/beta");
  });

  it("says nothing about a place it couldn't read", () => {
    render(<WaitingBand place={null} />);
    expect(screen.getByText("You’re on the waitlist.")).toBeVisible();
    expect(screen.queryByText(/in line/u)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Only you can see your place/u),
    ).not.toBeInTheDocument();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MatchCard, type Match } from "./MatchCard";

function qualifyingMatch(overrides: Partial<Match["opportunity"]> = {}): Match {
  return {
    opportunity: {
      id: "z80-2026",
      title: "Z80 Labs Pre-Seed",
      org: "Z80 Labs",
      type: "program",
      deadline: null,
      lastVerified: "2026-06-12",
      url: "https://z80.example.com",
      location: "Buffalo, NY",
      ...overrides,
    },
    fit: {
      reasons: ["matches your software work"],
      met: ["works in software", "based in Buffalo / WNY"],
      unmet: [],
    },
  };
}

describe("MatchCard", () => {
  it("renders the qualifying anatomy: BETA, title, why, met criteria, freshness", () => {
    render(<MatchCard match={qualifyingMatch()} recordUrl="/b/jacob" />);
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getByText("Z80 Labs Pre-Seed")).toBeInTheDocument();
    expect(screen.getByText("Why you")).toBeInTheDocument();
    expect(screen.getByText("matches your software work")).toBeInTheDocument();
    expect(screen.getByText("works in software")).toBeInTheDocument();
    // Verified-open freshness trust signal.
    expect(screen.getByText(/Verified open as of Jun 12/i)).toBeInTheDocument();
  });

  it("makes apply-with-record the hero when a record URL is present, and it is consented (two-step, never auto-sends)", () => {
    render(<MatchCard match={qualifyingMatch()} recordUrl="/b/jacob" />);
    const hero = screen.getByRole("button", {
      name: /apply with your record/i,
    });
    expect(hero).toBeInTheDocument();
    // Step 1 reveals what gets shared — nothing is sent yet, no link fires.
    fireEvent.click(hero);
    expect(
      screen.getByText(/Nothing is sent until you choose to/i),
    ).toBeInTheDocument();
    // Step 2 is an explicit consented link out to the real opportunity.
    const confirm = screen.getByRole("link", { name: /open with my record/i });
    expect(confirm).toHaveAttribute("href", "https://z80.example.com");
  });

  it("falls back to a 'View opportunity' hero when no record URL is given", () => {
    render(<MatchCard match={qualifyingMatch()} />);
    expect(
      screen.queryByRole("button", { name: /apply with your record/i }),
    ).not.toBeInTheDocument();
    const view = screen.getByRole("link", { name: /view opportunity/i });
    expect(view).toHaveAttribute("href", "https://z80.example.com");
  });

  it("shows the gap honestly (unmet criteria) without inventing a deadline", () => {
    const match = qualifyingMatch();
    match.fit.unmet = ["asks for students"];
    match.opportunity.deadline = "not a real date";
    render(<MatchCard match={match} recordUrl="/b/jacob" />);
    expect(screen.getByText("asks for students")).toBeInTheDocument();
    // Unparseable deadline renders verbatim, never coerced into a fake date.
    expect(screen.getByText("not a real date")).toBeInTheDocument();
  });

  it("omits the freshness stamp when there is no verified date (never invented)", () => {
    render(
      <MatchCard
        match={qualifyingMatch({ lastVerified: null })}
        recordUrl="/b/jacob"
      />,
    );
    expect(screen.queryByText(/Verified open as of/i)).not.toBeInTheDocument();
  });
});

import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Opportunity } from "@/types/accelerator";

import { OpportunityCard } from "../OpportunityCard";

function makeOpportunity(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: "opp-1",
    title: "Summer Internship",
    description: "Great opportunity for builders",
    organization: "Tech Buffalo",
    type: "internship",
    tags: ["react", "typescript"],
    link: "https://example.com/apply",
    addedBy: "admin",
    active: true,
    createdAt: new Date(),
    ...overrides,
  };
}

describe("OpportunityCard", () => {
  // ─── Basic Rendering ─────────────────────────────────────────────

  it("renders title, description, and organization", () => {
    render(<OpportunityCard opportunity={makeOpportunity()} />);

    expect(screen.getByText("Summer Internship")).toBeInTheDocument();
    expect(
      screen.getByText("Great opportunity for builders"),
    ).toBeInTheDocument();
    expect(screen.getByText("Tech Buffalo")).toBeInTheDocument();
  });

  // ─── Type Color Coding ──────────────────────────────────────────

  it.each([
    ["internship", "internship"],
    ["job", "job"],
    ["grant", "grant"],
    ["mentorship", "mentorship"],
    ["event", "event"],
    ["resource", "resource"],
    ["collaboration", "collaboration"],
  ] as const)("renders type badge for %s", (type) => {
    render(<OpportunityCard opportunity={makeOpportunity({ type })} />);
    expect(screen.getByText(type)).toBeInTheDocument();
  });

  // ─── External Link ──────────────────────────────────────────────

  it("renders as a link when opportunity has a URL", () => {
    render(<OpportunityCard opportunity={makeOpportunity()} />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "https://example.com/apply");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("renders as a div when no link is provided", () => {
    render(<OpportunityCard opportunity={makeOpportunity({ link: "" })} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows external link arrow when link exists", () => {
    render(<OpportunityCard opportunity={makeOpportunity()} />);
    // The arrow character
    expect(screen.getByText("↗")).toBeInTheDocument();
  });

  it("does not show external link arrow when no link", () => {
    render(<OpportunityCard opportunity={makeOpportunity({ link: "" })} />);
    expect(screen.queryByText("↗")).not.toBeInTheDocument();
  });

  // ─── Save Button ────────────────────────────────────────────────

  it("shows save button when onToggleSave is provided", () => {
    const onToggleSave = vi.fn();
    render(
      <OpportunityCard
        opportunity={makeOpportunity()}
        onToggleSave={onToggleSave}
      />,
    );

    expect(
      screen.getByRole("button", { name: /Save opportunity/ }),
    ).toBeInTheDocument();
  });

  it("shows unsave label when already saved", () => {
    render(
      <OpportunityCard
        opportunity={makeOpportunity()}
        isSaved={true}
        onToggleSave={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: /Unsave opportunity/ }),
    ).toBeInTheDocument();
  });

  it("calls onToggleSave with opportunity id when clicked", () => {
    const onToggleSave = vi.fn();
    render(
      <OpportunityCard
        opportunity={makeOpportunity()}
        onToggleSave={onToggleSave}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Save opportunity/ }));
    expect(onToggleSave).toHaveBeenCalledWith("opp-1");
  });

  it("does not show save button when onToggleSave is not provided", () => {
    render(<OpportunityCard opportunity={makeOpportunity()} />);
    expect(
      screen.queryByRole("button", { name: /save/i }),
    ).not.toBeInTheDocument();
  });

  // ─── Flag with Confirmation ─────────────────────────────────────

  it("shows flag button when onFlag is provided", () => {
    render(
      <OpportunityCard opportunity={makeOpportunity()} onFlag={vi.fn()} />,
    );

    expect(
      screen.getByRole("button", { name: /Report opportunity/ }),
    ).toBeInTheDocument();
  });

  it("shows confirmation dialog when flag button clicked", () => {
    render(
      <OpportunityCard opportunity={makeOpportunity()} onFlag={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Report opportunity/ }));
    expect(screen.getByText("Report this opportunity?")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(screen.getByText("No")).toBeInTheDocument();
  });

  it("calls onFlag when confirmation Yes is clicked", () => {
    const onFlag = vi.fn();
    render(<OpportunityCard opportunity={makeOpportunity()} onFlag={onFlag} />);

    fireEvent.click(screen.getByRole("button", { name: /Report opportunity/ }));
    fireEvent.click(screen.getByText("Yes"));
    expect(onFlag).toHaveBeenCalledWith("opp-1");
  });

  it("hides confirmation when No is clicked", () => {
    render(
      <OpportunityCard opportunity={makeOpportunity()} onFlag={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Report opportunity/ }));
    fireEvent.click(screen.getByText("No"));
    expect(
      screen.queryByText("Report this opportunity?"),
    ).not.toBeInTheDocument();
  });

  it("shows Reported text when isFlagged is true", () => {
    render(
      <OpportunityCard
        opportunity={makeOpportunity()}
        onFlag={vi.fn()}
        isFlagged={true}
      />,
    );

    expect(screen.getByText("Reported")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Report opportunity/ }),
    ).not.toBeInTheDocument();
  });

  // ─── Matched Tags ───────────────────────────────────────────────

  it("highlights matched tags", () => {
    render(
      <OpportunityCard
        opportunity={makeOpportunity()}
        matchedTags={["react", "node"]}
      />,
    );

    expect(screen.getByText("react")).toBeInTheDocument();
    expect(screen.getByText("node")).toBeInTheDocument();
  });

  it("does not show matched tags section when empty", () => {
    render(<OpportunityCard opportunity={makeOpportunity()} />);
    // The opportunity's own tags are not rendered (only matchedTags are)
    expect(screen.queryByText("react")).not.toBeInTheDocument();
  });

  // ─── Deadline Display ───────────────────────────────────────────

  it("shows deadline when provided", () => {
    render(
      <OpportunityCard
        opportunity={makeOpportunity({ deadline: "2026-06-15" })}
      />,
    );

    expect(screen.getByText(/Due/)).toBeInTheDocument();
    // Date display depends on locale/timezone, just verify it renders a month abbreviation
    expect(screen.getByText(/Jun \d+/)).toBeInTheDocument();
  });

  it("does not show deadline when not provided", () => {
    render(<OpportunityCard opportunity={makeOpportunity()} />);
    expect(screen.queryByText(/Due/)).not.toBeInTheDocument();
  });

  it("handles invalid deadline gracefully", () => {
    render(
      <OpportunityCard
        opportunity={makeOpportunity({ deadline: "not-a-date" })}
      />,
    );

    expect(screen.getByText(/Due/)).toBeInTheDocument();
    expect(screen.getByText(/not-a-date/)).toBeInTheDocument();
  });
});

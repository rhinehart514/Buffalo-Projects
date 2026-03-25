import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";

// Mock next/link
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock firebase/auth (for getIdToken in view stats)
vi.mock("firebase/auth", () => ({
  getAuth: () => ({ currentUser: null }),
}));

// Mock MilestoneForm since we test it separately
vi.mock("../MilestoneForm", () => ({
  MilestoneForm: ({
    week,
    onSubmit,
    submitLabel,
    onCancelEdit,
  }: {
    week: Week;
    onSubmit: () => void;
    submitLabel?: string;
    onCancelEdit?: () => void;
  }) => (
    <div data-testid={`milestone-form-w${week}`}>
      <span>{submitLabel ?? `Submit Week ${week} Milestone`}</span>
      <button onClick={onSubmit}>mock-submit</button>
      {onCancelEdit && <button onClick={onCancelEdit}>mock-cancel-edit</button>}
    </div>
  ),
}));

// Mock OpportunityCard
vi.mock("../OpportunityCard", () => ({
  OpportunityCard: ({ opportunity }: { opportunity: { title: string } }) => (
    <div data-testid="opportunity-card">{opportunity.title}</div>
  ),
}));

import { SoloDashboard } from "../SoloDashboard";

function makeBuilder(overrides: Partial<Builder> = {}): Builder {
  return {
    uid: "b1",
    name: "Test Builder",
    handle: "testbuilder",
    email: "test@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    currentWeek: 1,
    status: "active",
    tags: ["ai", "web"],
    projectTitle: "Test Project",
    projectDescription: "A test project",
    profilePublic: true,
    createdAt: new Date(),
    lastActiveAt: new Date(),
    ...overrides,
  };
}

function makeMilestone(
  overrides: Partial<WeeklyMilestone> = {},
): WeeklyMilestone {
  return {
    id: "m1",
    builderId: "b1",
    podId: "pod1",
    week: 1,
    shipped: "Built the landing page",
    learned: "Users prefer simple UIs",
    next: "Add payment integration",
    evidenceLinks: [],
    comments: [],
    submittedAt: new Date(),
    ...overrides,
  };
}

describe("SoloDashboard", () => {
  const onSubmitMilestone = vi.fn().mockResolvedValue(undefined);
  const onUpdateMilestone = vi.fn().mockResolvedValue(undefined);

  // ─── Header States ─────────────────────────────────────────────

  it("shows 'Get started' header for 0-milestone builders", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(
      screen.getByText(/Get started.*submit your first milestone/),
    ).toBeInTheDocument();
  });

  it("shows 'Your proof page is live' header when milestones exist", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Your proof page is live.")).toBeInTheDocument();
  });

  // ─── Proof Page Hero Card ──────────────────────────────────────

  it("shows builder name and proof page URL", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ name: "Jane Doe" })}
        displayName="Jane"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(
      screen.getByText("buffaloprojects.com/b/testbuilder"),
    ).toBeInTheDocument();
  });

  it("shows View proof page, Share, and Get embed buttons", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("View proof page")).toBeInTheDocument();
    expect(screen.getByText("Share")).toBeInTheDocument();
    expect(screen.getByText("Get embed")).toBeInTheDocument();
  });

  it("shows builder tags", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ tags: ["ai", "web", "design"] })}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("ai")).toBeInTheDocument();
    expect(screen.getByText("web")).toBeInTheDocument();
    expect(screen.getByText("design")).toBeInTheDocument();
  });

  // ─── Milestone Form ────────────────────────────────────────────

  it("shows form expanded by default for 0-milestone builders", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByTestId("milestone-form-w1")).toBeInTheDocument();
  });

  it("shows submit button (collapsed) for builders with milestones", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    const btn = screen.getByRole("button", { name: /Submit milestone #2/ });
    expect(btn).toBeInTheDocument();
  });

  it("reveals form when submit button is clicked", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Submit milestone #2/ }),
    );
    expect(screen.getByTestId("milestone-form-w2")).toBeInTheDocument();
  });

  // ─── Milestone Count ──────────────────────────────────────────

  it("shows milestone count in multiple locations", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    // Count appears in both header and log work section
    const matches = screen.getAllByText(/1 milestone shipped/);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("pluralizes milestone count correctly", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[
          makeMilestone({ id: "m1", week: 1 }),
          makeMilestone({ id: "m2", week: 2 }),
        ]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    const matches = screen.getAllByText(/2 milestones shipped/);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  // ─── Milestone History ────────────────────────────────────────

  it("shows History section with milestone details", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[
          makeMilestone({ id: "m1", week: 1, shipped: "First thing" }),
        ]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("History")).toBeInTheDocument();
    expect(screen.getByText("First thing")).toBeInTheDocument();
  });

  it("shows edit buttons when onUpdateMilestone is provided", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
        onUpdateMilestone={onUpdateMilestone}
      />,
    );

    expect(screen.getByText("Edit")).toBeInTheDocument();
  });

  it("does not show edit buttons when onUpdateMilestone is not provided", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.queryByText("Edit")).not.toBeInTheDocument();
  });

  // ─── Integration Checklist ────────────────────────────────────

  it("shows Keep It Alive section with integration items", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Keep it alive")).toBeInTheDocument();
    expect(
      screen.getByText(/Connect GitHub.*auto-updates/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Set a URL to monitor/)).toBeInTheDocument();
    expect(
      screen.getByText("Add a key metric to your proof page"),
    ).toBeInTheDocument();
  });

  it("shows checkmarks for connected integrations", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({
          githubUsername: "testuser",
          projectUrl: "https://example.com",
          metricLabel: "Users",
          metricValue: "42",
        })}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    // GitHub "Connect in settings" link should NOT appear when connected
    expect(
      screen.queryByText("Connect in settings →"),
    ).not.toBeInTheDocument();
  });

  // ─── Opportunities ────────────────────────────────────────────

  it("shows matched opportunities section", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Matched opportunities")).toBeInTheDocument();
    expect(
      screen.getByText(
        /notify you when new opportunities match your tags/,
      ),
    ).toBeInTheDocument();
  });

  it("renders matching opportunities by tag", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ tags: ["ai"] })}
        displayName="Test"
        milestones={[]}
        opportunities={[
          {
            id: "opp1",
            title: "AI Internship",
            organization: "TechCo",
            type: "internship",
            tags: ["ai"],
            link: "https://example.com",
            postedBy: "admin",
            createdAt: new Date(),
          } as never,
        ]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("AI Internship")).toBeInTheDocument();
  });

  // ─── View Stats ───────────────────────────────────────────────

  it("shows loading state for view stats", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Proof page views")).toBeInTheDocument();
    expect(screen.getByText("Loading view stats...")).toBeInTheDocument();
  });
});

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

import { ThisWeek } from "../ThisWeek";

function makeBuilder(overrides: Partial<Builder> = {}): Builder {
  return {
    uid: "b1",
    name: "Test Builder",
    handle: "testbuilder",
    email: "test@example.com",
    track: "builder",
    role: "builder",
    mode: "cohort",
    currentWeek: 1,
    status: "active",
    tags: [],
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

describe("ThisWeek", () => {
  const onSubmitMilestone = vi.fn().mockResolvedValue(undefined);
  const onUpdateMilestone = vi.fn().mockResolvedValue(undefined);

  // ─── Week Arc Rendering ──────────────────────────────────────────

  it("renders the 5-week journey arc in cohort mode", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 2 })}
        milestones={[makeMilestone({ week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    // All 5 week names should appear
    expect(screen.getByText("Orient")).toBeInTheDocument();
    expect(screen.getByText("Build")).toBeInTheDocument();
    expect(screen.getByText("Distribute")).toBeInTheDocument();
    expect(screen.getByText("Iterate")).toBeInTheDocument();
    expect(screen.getByText("Demo Day")).toBeInTheDocument();
  });

  // ─── Solo vs Cohort Mode ─────────────────────────────────────────

  it("renders solo mode with milestone count header", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={[makeMilestone({ week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText(/1 milestone shipped/i)).toBeInTheDocument();
  });

  it("renders solo mode plural for multiple milestones", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={[
          makeMilestone({ id: "m1", week: 1 }),
          makeMilestone({ id: "m2", week: 2 }),
        ]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText(/2 milestones shipped/i)).toBeInTheDocument();
  });

  // ─── Curriculum Display ──────────────────────────────────────────

  it("shows curriculum title and deliverable for current week", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1, track: "builder" })}
        milestones={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(
      screen.getByText("Orientation + Problem Selection"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Validated problem statement/)).toBeInTheDocument();
  });

  // ─── Submitted Milestone Display ─────────────────────────────────

  it("shows submitted milestone when current week has one", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1 })}
        milestones={[makeMilestone({ week: 1, shipped: "Shipped the MVP" })]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Shipped the MVP")).toBeInTheDocument();
    expect(screen.getByText(/Week 1 submitted/)).toBeInTheDocument();
  });

  // ─── Form When Not Submitted ────────────────────────────────────

  it("shows submit milestone button when no milestone for current week", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1 })}
        milestones={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Submit milestone")).toBeInTheDocument();
  });

  it("reveals milestone form when submit button is clicked", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1 })}
        milestones={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    fireEvent.click(screen.getByText("Submit milestone"));
    expect(screen.getByTestId("milestone-form-w1")).toBeInTheDocument();
  });

  // ─── Solo Mode: Form & Complete ─────────────────────────────────

  it("shows submit button in solo mode with label including milestone number", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={[makeMilestone({ week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    const btn = screen.getByRole("button", { name: /Submit milestone #2/ });
    expect(btn).toBeInTheDocument();
  });

  it("shows 'Proof page complete' badge in solo mode with 5 milestones", () => {
    const fiveMilestones = [1, 2, 3, 4, 5].map((w) =>
      makeMilestone({ id: `m${w}`, week: w as Week }),
    );

    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={fiveMilestones}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Proof page complete")).toBeInTheDocument();
  });

  it("shows 'All milestones shipped' celebration in solo mode with 5 milestones", () => {
    const fiveMilestones = [1, 2, 3, 4, 5].map((w) =>
      makeMilestone({ id: `m${w}`, week: w as Week }),
    );

    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={fiveMilestones}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("All milestones shipped")).toBeInTheDocument();
    expect(screen.getByText(/View your proof page/)).toBeInTheDocument();
  });

  // ─── Edit Button ────────────────────────────────────────────────

  it("shows edit button when onUpdateMilestone is provided and milestone is submitted", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1 })}
        milestones={[makeMilestone({ week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
        onUpdateMilestone={onUpdateMilestone}
      />,
    );

    expect(screen.getByText("Edit")).toBeInTheDocument();
  });

  it("does not show edit button when onUpdateMilestone is not provided", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1 })}
        milestones={[makeMilestone({ week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    // No edit buttons should appear
    expect(screen.queryByText("Edit")).not.toBeInTheDocument();
  });

  it("renders edit form when Edit is clicked on current week milestone", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 1 })}
        milestones={[makeMilestone({ week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
        onUpdateMilestone={onUpdateMilestone}
      />,
    );

    fireEvent.click(screen.getByText("Edit"));
    expect(screen.getByTestId("milestone-form-w1")).toBeInTheDocument();
    expect(screen.getByText("Update milestone")).toBeInTheDocument();
  });

  // ─── Completed State ────────────────────────────────────────────

  it("shows 'Program complete' when builder status is completed", () => {
    const allMilestones = [1, 2, 3, 4, 5].map((w) =>
      makeMilestone({ id: `m${w}`, week: w as Week }),
    );

    render(
      <ThisWeek
        builder={makeBuilder({ status: "completed", currentWeek: 5 })}
        milestones={allMilestones}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Program complete")).toBeInTheDocument();
    expect(screen.getByText(/You shipped 5 milestones/)).toBeInTheDocument();
    expect(screen.getByText(/View your proof page/)).toBeInTheDocument();
  });

  // ─── Previous Milestones History ────────────────────────────────

  it("shows previous milestones in cohort mode", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ currentWeek: 3 })}
        milestones={[
          makeMilestone({ id: "m1", week: 1, shipped: "Week one work" }),
          makeMilestone({ id: "m2", week: 2, shipped: "Week two work" }),
        ]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Previous milestones")).toBeInTheDocument();
    expect(screen.getByText(/Week one work/)).toBeInTheDocument();
    expect(screen.getByText(/Week two work/)).toBeInTheDocument();
  });

  // ─── Solo Mode: History ─────────────────────────────────────────

  it("shows History section in solo mode", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={[
          makeMilestone({ id: "m1", week: 1, shipped: "First milestone" }),
        ]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("History")).toBeInTheDocument();
    expect(screen.getByText(/First milestone/)).toBeInTheDocument();
  });

  // ─── Solo Mode: Edit History ────────────────────────────────────

  it("shows edit buttons in solo mode history when onUpdateMilestone provided", () => {
    render(
      <ThisWeek
        builder={makeBuilder({ mode: "solo" })}
        milestones={[makeMilestone({ id: "m1", week: 1 })]}
        onSubmitMilestone={onSubmitMilestone}
        onUpdateMilestone={onUpdateMilestone}
      />,
    );

    expect(screen.getByText("Edit")).toBeInTheDocument();
  });
});

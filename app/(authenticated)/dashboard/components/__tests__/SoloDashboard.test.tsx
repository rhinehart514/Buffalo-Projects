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

// Mock new dashboard components
vi.mock("../PrivacyControl", () => ({
  PrivacyControl: () => (
    <div data-testid="privacy-control">Privacy Control</div>
  ),
}));
vi.mock("../PageStrengthIndicator", () => ({
  PageStrengthIndicator: ({
    score,
    nextAction,
  }: {
    score: number;
    nextAction: string;
  }) => (
    <div data-testid="page-strength">
      Score: {score} - {nextAction}
    </div>
  ),
}));
vi.mock("../InlineSettings", () => ({
  InlineSettings: () => <div data-testid="inline-settings">Settings</div>,
}));
vi.mock("../GoPublicModal", () => ({
  GoPublicModal: () => null,
}));

// Mock auto-animate
vi.mock("@formkit/auto-animate/react", () => ({
  useAutoAnimate: () => [null],
}));

// Mock recharts
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  AreaChart: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Area: () => null,
  Tooltip: () => null,
  XAxis: () => null,
}));

// Mock @tabler/icons-react
vi.mock("@tabler/icons-react", () => ({
  IconCopy: () => <span>copy-icon</span>,
  IconCheck: () => <span>check-icon</span>,
  IconExternalLink: () => <span>link-icon</span>,
  IconCode: () => <span>code-icon</span>,
  IconEye: () => <span>eye-icon</span>,
  IconBrandGithub: () => <span>github-icon</span>,
  IconBrandLinkedin: () => <span>linkedin-icon</span>,
  IconWorld: () => <span>world-icon</span>,
  IconCircleDashed: () => <span>circle-icon</span>,
  IconChartBar: () => <span>chart-icon</span>,
  IconBriefcase: () => <span>briefcase-icon</span>,
  IconHeart: () => <span>heart-icon</span>,
  IconDownload: () => <span>download-icon</span>,
  IconUsers: () => <span>users-icon</span>,
  IconClock: () => <span>clock-icon</span>,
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

  it("shows personalized greeting when milestones exist", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Hey, Test")).toBeInTheDocument();
  });

  // ─── Proof Page Card ──────────────────────────────────────────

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

  it("shows View, Share, and Embed buttons in proof card", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("View")).toBeInTheDocument();
    expect(screen.getByText("Share")).toBeInTheDocument();
    expect(screen.getByText("Embed")).toBeInTheDocument();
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

  // ─── Log Work Card ────────────────────────────────────────────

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

  it("shows + Milestone button for builders with milestones", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    const btn = screen.getByRole("button", { name: /Milestone/ });
    expect(btn).toBeInTheDocument();
  });

  it("reveals form when + Milestone button is clicked", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Milestone/ }));
    expect(screen.getByTestId("milestone-form-w2")).toBeInTheDocument();
  });

  // ─── Milestone Count ──────────────────────────────────────────

  it("shows milestone count", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    const matches = screen.getAllByText(/1 milestone/);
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

    const matches = screen.getAllByText(/2 milestones/);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  // ─── Milestone History ────────────────────────────────────────

  it("shows milestone history with shipped text", () => {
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

  // ─── Dashboard Cards ────────────────────────────────────────

  it("shows Integrations card with integration status", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Integrations")).toBeInTheDocument();
    expect(screen.getByText("Connect GitHub")).toBeInTheDocument();
  });

  it("shows connected GitHub when username set", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ githubUsername: "testuser" })}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("GitHub connected")).toBeInTheDocument();
  });

  // ─── Opportunities ────────────────────────────────────────────

  it("shows Opportunities card", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Opportunities")).toBeInTheDocument();
    expect(
      screen.getByText(/notify you when opportunities match your tags/),
    ).toBeInTheDocument();
  });

  // ─── Views Card ──────────────────────────────────────────────

  it("shows Views & Discovery card", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByText("Views & Discovery")).toBeInTheDocument();
  });

  // ─── Network Card ─────────────────────────────────────────────

  it("shows page strength indicator", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        onSubmitMilestone={onSubmitMilestone}
      />,
    );

    expect(screen.getByTestId("page-strength")).toBeInTheDocument();
  });
});

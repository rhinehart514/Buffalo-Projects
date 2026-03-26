import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Builder, WeeklyMilestone } from "@/types/accelerator";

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
  IconBrandVercel: () => <span>vercel-icon</span>,
  IconBrandMedium: () => <span>medium-icon</span>,
  IconPackage: () => <span>package-icon</span>,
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
    privacy: "public",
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
  // ─── Header ─────────────────────────────────────────────────

  it("shows personalized greeting for all users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(screen.getByText("Hey, Test")).toBeInTheDocument();
  });

  it("shows new-user subtitle when no milestones or projects", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(
      screen.getByText(
        "Your project page is empty. Log your first milestone to get started.",
      ),
    ).toBeInTheDocument();
  });

  it("shows milestone count in subtitle for returning users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
      />,
    );

    const matches = screen.getAllByText(/1 milestone/);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  // ─── Quick Stats ──────────────────────────────────────────────

  it("shows stat cards with correct values", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        projects={[]}
        vouches={[]}
      />,
    );

    expect(screen.getByText("Work Entries")).toBeInTheDocument();
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Vouches")).toBeInTheDocument();
  });

  it("shows zeros for new users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[]}
        vouches={[]}
      />,
    );

    // All three stat cards should show 0
    const zeros = screen.getAllByText("0");
    expect(zeros.length).toBe(3);
  });

  // ─── Primary CTA ─────────────────────────────────────────────

  it("shows log work CTA linking to /dashboard/log", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
      />,
    );

    const cta = screen.getByText("View Activity");
    expect(cta).toBeInTheDocument();
    const link = cta.closest("a");
    expect(link).toHaveAttribute("href", "/dashboard/log");
  });

  it("shows first-milestone prompt for new users in CTA", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(
      screen.getByText("Connect GitHub or add your first work entry."),
    ).toBeInTheDocument();
  });

  // ─── Summary Cards ─────────────────────────────────────────

  it("shows Profile summary card linking to /dashboard/profile", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(
      screen.getByText("buffaloprojects.com/b/testbuilder"),
    ).toBeInTheDocument();
    const profileLink = screen.getByText("Profile").closest("a");
    expect(profileLink).toHaveAttribute("href", "/dashboard/profile");
  });

  it("shows Integrations summary card linking to /dashboard/integrations", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(screen.getByText("Integrations")).toBeInTheDocument();
    const intLink = screen.getByText("Integrations").closest("a");
    expect(intLink).toHaveAttribute("href", "/dashboard/integrations");
  });

  it("shows GitHub username in integrations card when connected", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ githubUsername: "octocat" })}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(screen.getByText("GitHub: octocat")).toBeInTheDocument();
  });

  it("shows connect prompt in integrations card when no GitHub", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(
      screen.getByText("Connect GitHub to auto-log work"),
    ).toBeInTheDocument();
  });

  // ─── Milestone count pluralization ────────────────────────────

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
      />,
    );

    const matches = screen.getAllByText(/2 milestones/);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });
});

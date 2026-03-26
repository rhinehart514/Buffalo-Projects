import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Builder, WeeklyMilestone, WorkEntry } from "@/types/accelerator";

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
vi.mock("@tabler/icons-react", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const handler = {
    get(target: Record<string, unknown>, prop: string) {
      if (prop in target) {
        return target[prop];
      }
      if (typeof prop === "string" && prop.startsWith("Icon")) {
        return () => <span>{prop}</span>;
      }
      return undefined;
    },
  };
  return new Proxy({ ...actual }, handler);
});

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

function makeWorkEntry(overrides: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id: "w1",
    builderId: "b1",
    source: "manual",
    title: "Test entry",
    visibility: "public",
    dateKey: new Date().toISOString().slice(0, 10),
    occurredAt: new Date(),
    createdAt: new Date(),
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

  it("shows new-user subtitle when no milestones, projects, or entries", () => {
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
        "Your project page is empty. Complete the steps below to get started.",
      ),
    ).toBeInTheDocument();
  });

  // ─── Onboarding Checklist (new users) ────────────────────────

  it("shows onboarding checklist for new users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[]}
        workEntries={[]}
      />,
    );

    expect(screen.getByText("Get started")).toBeInTheDocument();
    expect(screen.getByText("Connect GitHub")).toBeInTheDocument();
    expect(screen.getByText("Add a project")).toBeInTheDocument();
    expect(screen.getByText("Log your first entry")).toBeInTheDocument();
  });

  // ─── Quick Stats (returning users) ────────────────────────────

  it("shows stat cards with correct labels for returning users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        projects={[]}
        vouches={[]}
        workEntries={[]}
      />,
    );

    expect(screen.getByText("Work Entries")).toBeInTheDocument();
    // "Projects" appears in both stat card and QuickActionGrid
    expect(screen.getAllByText("Projects").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Vouches")).toBeInTheDocument();
  });

  // ─── Quick Action Grid ──────────────────────────────────────

  it("shows quick action grid with Log Work linking to /dashboard/log", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("Log Work")).toBeInTheDocument();
    const link = screen.getByText("Log Work").closest("a");
    expect(link).toHaveAttribute("href", "/dashboard/log");
  });

  it("shows Profile in quick action grid linking to /dashboard/profile", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("Profile")).toBeInTheDocument();
    const profileLink = screen.getByText("Profile").closest("a");
    expect(profileLink).toHaveAttribute("href", "/dashboard/profile");
  });

  it("shows Integrations in quick action grid linking to /dashboard/integrations", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("Integrations")).toBeInTheDocument();
    const intLink = screen.getByText("Integrations").closest("a");
    expect(intLink).toHaveAttribute("href", "/dashboard/integrations");
  });

  it("shows GitHub connected status when username present", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ githubUsername: "octocat" })}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("GitHub connected")).toBeInTheDocument();
  });

  it("shows connect prompt when no GitHub", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("Connect GitHub to auto-log")).toBeInTheDocument();
  });

  it("shows handle URL in Profile quick action", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(
      screen.getByText("buffaloprojects.com/b/testbuilder"),
    ).toBeInTheDocument();
  });

  // ─── Subtitle for returning users ───────────────────────────

  it("shows entry count in subtitle for returning users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[makeMilestone()]}
        opportunities={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    // "1 entry logged" appears in both subtitle and QuickActionGrid
    expect(screen.getAllByText(/1 entry logged/).length).toBeGreaterThanOrEqual(
      1,
    );
  });
});

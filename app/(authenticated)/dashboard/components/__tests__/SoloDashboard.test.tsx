import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Builder, WorkEntry } from "@/types/accelerator";

// Mock next/navigation (App Router)
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));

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

// Mock firebase/auth (for getIdToken in connect flow)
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
    privacy: "private",
    createdAt: new Date(),
    lastActiveAt: new Date(),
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
  it("shows personalized greeting", () => {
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

  it("shows auto-building subtitle for new users", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(
      screen.getByText("Your dashboard builds itself as you connect tools."),
    ).toBeInTheDocument();
  });

  it("shows Connect GitHub CTA when not connected", () => {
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

    expect(screen.getAllByText("Connect GitHub").length).toBeGreaterThanOrEqual(
      1,
    );
  });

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
    // Two onboarding steps: Connect GitHub + Add a project
    expect(screen.getByText("Add a project")).toBeInTheDocument();
  });

  it("shows stat cards for returning users with work entries", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[]}
        vouches={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("Work Entries")).toBeInTheDocument();
    expect(screen.getByText("Vouches")).toBeInTheDocument();
  });

  it("shows empty projects state with link to add", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("No projects yet.")).toBeInTheDocument();
    expect(screen.getByText("Add your first project →")).toBeInTheDocument();
  });

  it("shows legacy workspaces as project cards", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[]}
        workEntries={[makeWorkEntry()]}
        legacyWorkspaces={[
          {
            id: "ws1",
            projectName: "Old Project",
            description: "From months ago",
            oneLiner: "My old pitch",
            stage: "prototype",
            lastModified: null,
            createdAt: null,
          },
        ]}
      />,
    );

    expect(screen.getByText("Old Project")).toBeInTheDocument();
    expect(screen.getByText("My old pitch")).toBeInTheDocument();
    expect(screen.getByText("prototype")).toBeInTheDocument();
  });
});

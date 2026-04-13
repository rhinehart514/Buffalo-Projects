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

describe("SoloDashboard (Studio layout)", () => {
  it("shows builder name in header", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
      />,
    );

    expect(screen.getByText("Test")).toBeInTheDocument();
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
    expect(screen.getByText("Connect GitHub")).toBeInTheDocument();
    expect(screen.getByText("Add a project")).toBeInTheDocument();
  });

  it("shows empty projects state with inline create action", () => {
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

    expect(screen.getByText("No projects yet")).toBeInTheDocument();
    expect(screen.getByText("Add manually")).toBeInTheDocument();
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

  it("shows recent activity for users with entries", () => {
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

    expect(screen.getByText("Recent Activity")).toBeInTheDocument();
    expect(screen.getByText("Test entry")).toBeInTheDocument();
  });

  it("shows Preview page link when builder has handle", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ handle: "testbuilder" })}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    const link = screen.getByRole("link", { name: /Preview page/ });
    expect(link).toHaveAttribute("href", "/b/testbuilder");
  });

  it("shows Projects section label for non-new users", () => {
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

    expect(screen.getByText("Projects")).toBeInTheDocument();
  });
});

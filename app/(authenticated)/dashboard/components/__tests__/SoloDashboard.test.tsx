import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type {
  Builder,
  Opportunity,
  Project,
  WorkEntry,
} from "@/types/accelerator";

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

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "p1",
    builderId: "b1",
    title: "My Project",
    description: "A real project",
    privacy: "public",
    createdAt: new Date(),
    lastActiveAt: new Date(),
    ...overrides,
  } as Project;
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

function makeOpportunity(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: "opp1",
    title: "Test Grant",
    description: "A test opportunity",
    organization: "Test Org",
    type: "grant",
    tags: ["ai"],
    link: "https://example.com",
    ...overrides,
  };
}

describe("SoloDashboard (Command Center)", () => {
  it("shows onboarding with project creation for new users", () => {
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

    // New user sees their name and the onboarding prompt
    expect(screen.getByText("Test")).toBeInTheDocument();
    expect(screen.getByText("What are you building?")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add a project/ }),
    ).toBeInTheDocument();
  });

  it("shows active project module when a project exists", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[makeProject()]}
        workEntries={[makeWorkEntry({ projectId: "p1" })]}
      />,
    );

    // Active project module shows project title
    expect(screen.getByText("My Project")).toBeInTheDocument();
    // Quick capture input is present
    expect(
      screen.getByPlaceholderText("What did you ship today?"),
    ).toBeInTheDocument();
    // Activity entry shows
    expect(screen.getByText("Test entry")).toBeInTheDocument();
  });

  it("shows opportunity strip with opportunities", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[makeOpportunity()]}
        projects={[makeProject()]}
        workEntries={[]}
      />,
    );

    expect(screen.getByText("Opportunities")).toBeInTheDocument();
    expect(screen.getByText("Test Grant")).toBeInTheDocument();
    expect(screen.getByText("Test Org")).toBeInTheDocument();
  });

  it("shows empty opportunities message when none exist", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[makeProject()]}
        workEntries={[]}
      />,
    );

    expect(screen.getByText("No opportunities yet.")).toBeInTheDocument();
  });

  it("shows page health with builder handle", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ handle: "testbuilder" })}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[makeProject()]}
        workEntries={[]}
      />,
    );

    expect(
      screen.getByText("buffaloprojects.com/b/testbuilder"),
    ).toBeInTheDocument();
  });

  it("shows legacy workspaces", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[makeProject()]}
        workEntries={[]}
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

  it("shows integrations section with GitHub status", () => {
    render(
      <SoloDashboard
        builder={makeBuilder({ githubUsername: "testuser" })}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[makeProject()]}
        workEntries={[]}
      />,
    );

    expect(screen.getByText("GitHub")).toBeInTheDocument();
    expect(screen.getByText("Connected")).toBeInTheDocument();
  });

  it("shows stats when projects and entries exist", () => {
    render(
      <SoloDashboard
        builder={makeBuilder()}
        displayName="Test"
        milestones={[]}
        opportunities={[]}
        projects={[makeProject()]}
        workEntries={[makeWorkEntry()]}
      />,
    );

    expect(screen.getByText("Stats")).toBeInTheDocument();
    expect(screen.getByText("project")).toBeInTheDocument();
  });
});

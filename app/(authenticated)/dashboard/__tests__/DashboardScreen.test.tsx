import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Mocks (must be before component import) ─────────────────────────

// Mock next/link as a simple anchor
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

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

// Mock celebrate (fires confetti, not needed in tests)
vi.mock("@/lib/celebrate", () => ({
  celebrateMilestone: vi.fn(),
}));

// Mock authStore — hoisted so we can mutate before render
const mockAuthState = vi.hoisted(() => ({
  user: null as { uid: string; email: string; displayName: string } | null,
  loading: false,
  builderHandle: null as string | null,
  setBuilderHandle: vi.fn(),
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: Object.assign(() => mockAuthState, {
    getState: () => mockAuthState,
  }),
}));

// Mock heavy child components as simple placeholders
vi.mock("../components/IdentityCard", () => ({
  IdentityCard: () => <div data-testid="identity-card">IdentityCard</div>,
}));
vi.mock("../components/MetricWidget", () => ({
  MetricWidget: () => <div data-testid="metric-widget">MetricWidget</div>,
}));
vi.mock("../components/ProjectPreview", () => ({
  ProjectPreview: () => <div data-testid="project-preview">ProjectPreview</div>,
}));
vi.mock("../components/ThisWeek", () => ({
  ThisWeek: () => <div data-testid="this-week">ThisWeek</div>,
}));
vi.mock("../components/Timeline", () => ({
  Timeline: () => <div data-testid="timeline">Timeline</div>,
}));
vi.mock("../components/OpportunityCard", () => ({
  OpportunityCard: ({ opportunity }: { opportunity: { title: string } }) => (
    <div data-testid="opportunity-card">{opportunity.title}</div>
  ),
}));
vi.mock("../components/PostCohortDashboard", () => ({
  PostCohortDashboard: () => (
    <div data-testid="post-cohort-dashboard">PostCohortDashboard</div>
  ),
}));
vi.mock("../components/PreLaunchDashboard", () => ({
  PreLaunchDashboard: () => (
    <div data-testid="pre-launch-dashboard">PreLaunchDashboard</div>
  ),
}));
vi.mock("../components/SoloDashboard", () => ({
  SoloDashboard: () => (
    <div data-testid="solo-dashboard">SoloDashboard</div>
  ),
}));

import { toast } from "sonner";
import { mockAuth } from "@/test/setup/firebase-mocks";
import { DashboardScreen } from "../DashboardScreen";

// ── Helpers ──────────────────────────────────────────────────────────

const mockBuilder = {
  uid: "test-user-id",
  name: "Test User",
  handle: "testuser",
  email: "test@example.com",
  track: "builder" as const,
  role: "builder" as const,
  mode: "solo" as const,
  tags: ["ai"],
  projectTitle: "Test Project",
  projectDescription: "A test project",
  profilePublic: true,
  currentWeek: 1,
  status: "active" as const,
  createdAt: new Date(),
  lastActiveAt: new Date(),
};

function mockFetchResponses(overrides: Record<string, () => Response> = {}) {
  const defaults: Record<string, () => Response> = {
    "/api/builder": () =>
      new Response(JSON.stringify({ builder: mockBuilder }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    "/api/builder/milestones": () =>
      new Response(JSON.stringify({ milestones: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    "/api/opportunities": () =>
      new Response(JSON.stringify({ opportunities: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  };

  const responses = { ...defaults, ...overrides };

  vi.spyOn(global, "fetch").mockImplementation((input) => {
    const url = typeof input === "string" ? input : input.toString();
    // Strip query params for matching
    const path = url.split("?")[0];
    const factory = responses[path!];
    if (factory) {
      return Promise.resolve(factory());
    }
    return Promise.resolve(new Response("Not found", { status: 404 }));
  });
}

const mockCurrentUser = {
  uid: "test-user-id",
  email: "test@example.com",
  displayName: "Test User",
  getIdToken: vi.fn().mockResolvedValue("mock-id-token"),
};

function setSignedIn() {
  mockAuthState.user = {
    uid: "test-user-id",
    email: "test@example.com",
    displayName: "Test User",
  };
  mockAuthState.loading = false;
  // Also set the firebase auth mock so dynamic import("firebase/auth") works
  mockAuth.currentUser = mockCurrentUser;
}

function setSignedOut() {
  mockAuthState.user = null;
  mockAuthState.loading = false;
  mockAuth.currentUser = null;
}

function setAuthLoading() {
  mockAuthState.user = null;
  mockAuthState.loading = true;
}

// ── Tests ────────────────────────────────────────────────────────────

describe("DashboardScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    localStorage.clear();
    setSignedOut();
  });

  // ── Loading State ─────────────────────────────────────────────────

  it("shows loading skeleton while auth is loading", () => {
    setAuthLoading();
    render(<DashboardScreen />);

    // The loading state renders animate-pulse skeleton elements
    const pulseElements = document.querySelectorAll(".animate-pulse");
    expect(pulseElements.length).toBeGreaterThan(0);
  });

  it("shows loading skeleton while fetching builder data", () => {
    setSignedIn();
    // Don't resolve fetch — leave it pending
    vi.spyOn(global, "fetch").mockImplementation(
      () => new Promise(() => {}), // never resolves
    );
    render(<DashboardScreen />);

    const pulseElements = document.querySelectorAll(".animate-pulse");
    expect(pulseElements.length).toBeGreaterThan(0);
  });

  // ── Not Signed In ─────────────────────────────────────────────────

  it("shows sign-in prompt when user is null", async () => {
    setSignedOut();
    render(<DashboardScreen />);

    await waitFor(() => {
      expect(screen.getByText("Sign in required")).toBeInTheDocument();
    });
    expect(
      screen.getByText("You need to be signed in to access your dashboard."),
    ).toBeInTheDocument();

    const signInLink = screen.getByRole("link", { name: /Sign in/ });
    expect(signInLink).toHaveAttribute("href", "/signin");
  });

  // ── New Builder (No Profile) → SoloOnboarding Wizard ─────────────

  it("shows SoloOnboarding wizard when builder API returns 404", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({}), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(
        screen.getByText("Welcome to Buffalo Projects"),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(
        "Set up your builder profile in 30 seconds. No invite needed.",
      ),
    ).toBeInTheDocument();
  });

  // ── Wizard Step Progression ───────────────────────────────────────

  it("progresses through wizard steps 1 → 2 → 3", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({}), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(
        screen.getByText("Welcome to Buffalo Projects"),
      ).toBeInTheDocument();
    });

    // Step 1: name + project title
    const nameInput = screen.getByLabelText(/Your name/i);
    expect(nameInput).toBeInTheDocument();
    fireEvent.change(nameInput, { target: { value: "Jane Doe" } });

    const projectInput = screen.getByLabelText(/What are you building/i);
    fireEvent.change(projectInput, {
      target: { value: "A cool project" },
    });

    // Click Next to go to step 2
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    // Step 2: track selection + tags
    await waitFor(() => {
      expect(screen.getByText("Startup Builder")).toBeInTheDocument();
    });
    expect(screen.getByText("Operator Builder")).toBeInTheDocument();
    expect(screen.getByLabelText(/Tags/i)).toBeInTheDocument();

    // Click Next to go to step 3
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    // Step 3: seeking types + create button
    await waitFor(() => {
      expect(screen.getByText("What are you looking for?")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Start building/ }),
    ).toBeInTheDocument();
  });

  // ── Profile Creation on Wizard Completion ─────────────────────────

  it.skip("creates profile via POST on wizard completion", async () => {
    setSignedIn();
    let postCalled = false;

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const path = url.split("?")[0];

      // POST to /api/builder = profile creation
      if (path === "/api/builder" && init?.method === "POST") {
        postCalled = true;
        const body = JSON.parse(init.body as string);
        expect(body.name).toBe("Jane Doe");
        expect(body.track).toBe("builder");
        return Promise.resolve(
          new Response(JSON.stringify({ builder: mockBuilder }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }

      // GET to /api/builder — first call returns 404 (new builder),
      // subsequent calls return builder (after creation)
      if (path === "/api/builder") {
        if (!postCalled) {
          return Promise.resolve(
            new Response(JSON.stringify({}), {
              status: 404,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        return Promise.resolve(
          new Response(JSON.stringify({ builder: mockBuilder }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }

      // Other endpoints
      if (path === "/api/builder/milestones") {
        return Promise.resolve(
          new Response(JSON.stringify({ milestones: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (path === "/api/opportunities") {
        return Promise.resolve(
          new Response(JSON.stringify({ opportunities: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }

      return Promise.resolve(new Response("Not found", { status: 404 }));
    });

    render(<DashboardScreen />);

    // Wait for wizard
    await waitFor(() => {
      expect(
        screen.getByText("Welcome to Buffalo Projects"),
      ).toBeInTheDocument();
    });

    // Fill step 1
    fireEvent.change(screen.getByLabelText(/Your name/i), {
      target: { value: "Jane Doe" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    // Fill step 2
    await waitFor(() => {
      expect(screen.getByText("Startup Builder")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    // Step 3 — click "Start building"
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Start building/ }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Start building/ }));

    // Verify the POST was called and success toast fired
    await waitFor(() => {
      expect(postCalled).toBe(true);
    });
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        "Profile created! Submit your first milestone to get started.",
      );
    });
  });

  // ── Returning Builder → Dashboard ─────────────────────────────────

  it("shows SoloDashboard for a returning solo builder", async () => {
    setSignedIn();
    mockFetchResponses();

    render(<DashboardScreen />);

    // Solo builder routes to SoloDashboard
    await waitFor(() => {
      expect(screen.getByTestId("solo-dashboard")).toBeInTheDocument();
    });

    // Should NOT show onboarding
    expect(
      screen.queryByText("Welcome to Buffalo Projects"),
    ).not.toBeInTheDocument();
  });

  it("shows cohort dashboard content for a returning cohort builder", async () => {
    setSignedIn();
    const cohortBuilder = {
      ...mockBuilder,
      mode: "cohort" as const,
      currentWeek: 1,
      cohort: "spring-2026",
    };
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({ builder: cohortBuilder }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      "/api/builder/milestones": () =>
        new Response(
          JSON.stringify({
            milestones: [
              {
                id: "m1",
                builderId: "builder-1",
                week: 1,
                shipped: "Built the landing page",
                learned: "Tailwind is fast",
                nextWeek: "Add auth",
                submittedAt: new Date().toISOString(),
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    });

    render(<DashboardScreen />);

    // Should render the cohort dashboard child components
    await waitFor(() => {
      expect(screen.getByTestId("identity-card")).toBeInTheDocument();
    });
    expect(screen.getByTestId("this-week")).toBeInTheDocument();
    expect(screen.getByTestId("metric-widget")).toBeInTheDocument();
    expect(screen.getByTestId("project-preview")).toBeInTheDocument();
    expect(screen.getByTestId("timeline")).toBeInTheDocument();
  });

  // ── Error State ───────────────────────────────────────────────────

  it("shows error state with retry button when fetch fails", async () => {
    setSignedIn();
    vi.spyOn(global, "fetch").mockRejectedValue(new Error("Network error"));

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    });
    expect(
      screen.getByText("We couldn't load your dashboard. Please try again."),
    ).toBeInTheDocument();

    const retryButton = screen.getByRole("button", { name: /Retry/ });
    expect(retryButton).toBeInTheDocument();
  });

  it("shows error state when builder API returns 500", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({ error: "Internal error" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    });
  });

  it("retries data fetch when retry button is clicked", async () => {
    setSignedIn();
    let callCount = 0;

    vi.spyOn(global, "fetch").mockImplementation((input) => {
      const url = typeof input === "string" ? input : input.toString();
      const path = url.split("?")[0];

      if (path === "/api/builder") {
        callCount++;
        // First call fails, second succeeds
        if (callCount <= 1) {
          return Promise.reject(new Error("Network error"));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ builder: mockBuilder }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }

      if (path === "/api/builder/milestones") {
        return Promise.resolve(
          new Response(JSON.stringify({ milestones: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (path === "/api/opportunities") {
        return Promise.resolve(
          new Response(JSON.stringify({ opportunities: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }

      return Promise.resolve(new Response("Not found", { status: 404 }));
    });

    render(<DashboardScreen />);

    // Wait for error state
    await waitFor(() => {
      expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    });

    // Click retry
    fireEvent.click(screen.getByRole("button", { name: /Retry/ }));

    // Should now show solo dashboard (mockBuilder has mode: "solo")
    await waitFor(() => {
      expect(screen.getByTestId("solo-dashboard")).toBeInTheDocument();
    });
  });

  // ── Cohort Link ───────────────────────────────────────────────────

  it("'Sign up for a cohort' link points to /signup in wizard", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({}), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(
        screen.getByText("Welcome to Buffalo Projects"),
      ).toBeInTheDocument();
    });

    const cohortLink = screen.getByRole("link", {
      name: /Sign up for a cohort/,
    });
    expect(cohortLink).toHaveAttribute("href", "/signup");
  });

  // ── Builder With Null Response Body ───────────────────────────────

  it("shows wizard when builder API returns 200 with null builder", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({ builder: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(
        screen.getByText("Welcome to Buffalo Projects"),
      ).toBeInTheDocument();
    });
  });

  // ── Wizard Back Navigation ────────────────────────────────────────

  it("navigates back from step 2 to step 1 using Back button", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({}), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Your name/i)).toBeInTheDocument();
    });

    // Go to step 2
    fireEvent.change(screen.getByLabelText(/Your name/i), {
      target: { value: "Test" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    await waitFor(() => {
      expect(screen.getByText("Startup Builder")).toBeInTheDocument();
    });

    // Go back to step 1
    fireEvent.click(screen.getByRole("button", { name: /Back/ }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Your name/i)).toBeInTheDocument();
    });
    // Name should be preserved
    expect(screen.getByDisplayValue("Test")).toBeInTheDocument();
  });

  // ── Wizard Disables Next When Name Empty ──────────────────────────

  it("disables Next button on step 1 when name is empty", async () => {
    setSignedIn();
    mockFetchResponses({
      "/api/builder": () =>
        new Response(JSON.stringify({}), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    });

    render(<DashboardScreen />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Your name/i)).toBeInTheDocument();
    });

    // Clear the name (may be prefilled from displayName)
    fireEvent.change(screen.getByLabelText(/Your name/i), {
      target: { value: "" },
    });

    const nextButton = screen.getByRole("button", { name: /Next/ });
    expect(nextButton).toBeDisabled();
  });
});

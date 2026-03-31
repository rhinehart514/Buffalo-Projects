import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
}));

// Mock firebase/auth — the component dynamically imports it
vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: {
      uid: "admin-uid-123",
      email: "admin@buffalo.dev",
      getIdToken: vi.fn().mockResolvedValue("mock-id-token"),
    },
  }),
}));

// Mock authStore
const mockAuthStore = {
  user: { uid: "admin-uid-123", email: "admin@buffalo.dev" },
};
vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => mockAuthStore,
}));

vi.mock("@/lib/getIdToken", () => ({
  getIdToken: vi.fn(async () => "mock-id-token"),
}));

import { AdminDashboard } from "../AdminDashboard";

// ─── Helpers ──────────────────────────────────────────────────────────────

function mockFetchResponses(overrides: Record<string, unknown> = {}) {
  const defaults: Record<string, unknown> = {
    "/api/admin/verify": { isAdmin: true },
    "/api/admin/applications?status=all": { applications: [] },
    "/api/admin/applications?status=pending": { applications: [] },
  };
  const responses = { ...defaults, ...overrides };

  global.fetch = vi.fn().mockImplementation((url: string) => {
    const key = Object.keys(responses).find((k) => url.includes(k));
    if (key) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(responses[key]),
      });
    }
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({}),
    });
  }) as unknown as typeof fetch;
}

function mockFetchReject() {
  global.fetch = vi
    .fn()
    .mockRejectedValue(new Error("Network error")) as unknown as typeof fetch;
}

function mockFetchAdminDenied() {
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes("/api/admin/verify")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ isAdmin: false }),
      });
    }
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({}),
    });
  }) as unknown as typeof fetch;
}

function mockFetchVerifyFails() {
  global.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes("/api/admin/verify")) {
      return Promise.resolve({
        ok: false,
        status: 403,
        json: () => Promise.resolve({ error: "Forbidden" }),
      });
    }
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({}),
    });
  }) as unknown as typeof fetch;
}

// ─── Tests ────────────────────────────────────────────────────────────────

describe("AdminDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthStore.user = { uid: "admin-uid-123", email: "admin@buffalo.dev" };
  });

  // ─── 1. Loading State ─────────────────────────────────────────────────

  it("shows loading state while checking admin access", () => {
    // fetch never resolves — stays in loading
    global.fetch = vi
      .fn()
      .mockReturnValue(new Promise(() => {})) as unknown as typeof fetch;

    render(<AdminDashboard />);

    expect(screen.getByText("Checking access...")).toBeInTheDocument();
  });

  // ─── 2. Non-Admin Rejection ───────────────────────────────────────────

  it("non-admin sees rejection message", async () => {
    mockFetchAdminDenied();

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Access Denied")).toBeInTheDocument();
    });
    expect(
      screen.getByText("This page is restricted to program operators."),
    ).toBeInTheDocument();
  });

  // ─── 3. Admin Sees Dashboard With Tabs ────────────────────────────────

  it("admin sees dashboard with tabs", async () => {
    mockFetchResponses();

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(
        screen.getByText("Buffalo Projects — Cohort 1"),
      ).toBeInTheDocument();
    });

    // All 6 tab buttons should be present
    expect(screen.getByText("applications")).toBeInTheDocument();
    expect(screen.getByText("info-sessions")).toBeInTheDocument();
    expect(screen.getByText("mentors")).toBeInTheDocument();
    expect(screen.getByText("builders")).toBeInTheDocument();
    expect(screen.getByText("pods")).toBeInTheDocument();
    expect(screen.getByText("opportunities")).toBeInTheDocument();
  });

  // ─── 4. Tab Switching — Info Sessions ─────────────────────────────────

  it("tab switching renders correct content for info sessions", async () => {
    mockFetchResponses({
      "/api/admin/info-sessions": {
        signups: [
          {
            id: "s1",
            name: "Jane Doe",
            email: "jane@test.com",
            interest: "Startup ideas",
            submittedAt: "2026-03-10T00:00:00Z",
          },
        ],
      },
    });

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("applications")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("info-sessions"));

    await waitFor(() => {
      expect(screen.getByText("1 signups")).toBeInTheDocument();
    });
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
  });

  // ─── 5. Applications Tab Active By Default ────────────────────────────

  it("applications tab is shown by default", async () => {
    mockFetchResponses();

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(
        screen.getByText("Buffalo Projects — Cohort 1"),
      ).toBeInTheDocument();
    });

    // The applications tab content includes filter buttons and count labels
    // "pending" appears as both a count label and a filter button
    expect(screen.getAllByText("pending").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("accepted").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("rejected").length).toBeGreaterThanOrEqual(2);

    // The "all" filter button is unique to the applications tab
    expect(screen.getByText("all")).toBeInTheDocument();
  });

  // ─── 6. Empty State — Applications ────────────────────────────────────

  it("shows empty state when no applications exist", async () => {
    mockFetchResponses({
      "/api/admin/applications?status=pending": { applications: [] },
    });

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("No applications yet.")).toBeInTheDocument();
    });
  });

  // ─── 7. Loading State While Fetching Builders Tab Data ──────────────

  it("shows loading state while fetching builders data", async () => {
    // Verify and applications resolve quickly, but builders never resolves
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/api/admin/verify")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ isAdmin: true }),
        });
      }
      if (url.includes("/api/admin/builders")) {
        // Never resolves — stays in loading
        return new Promise(() => {});
      }
      if (url.includes("/api/admin/applications")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ applications: [] }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      });
    }) as unknown as typeof fetch;

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("builders")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("builders"));

    // Builders tab has its own loading state via buildersLoading
    await waitFor(() => {
      expect(screen.getByText("Loading...")).toBeInTheDocument();
    });
  });

  // ─── 8. Error State — Verify Fetch Fails ──────────────────────────────

  it("shows access denied when admin verify fetch fails with network error", async () => {
    mockFetchReject();

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Access Denied")).toBeInTheDocument();
    });
  });

  it("shows access denied when admin verify returns non-ok response", async () => {
    mockFetchVerifyFails();

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("Access Denied")).toBeInTheDocument();
    });
  });

  // ─── 9. Application Counts Display ────────────────────────────────────

  it.skip("displays pending, accepted, and rejected counts from allApplications", async () => {
    const makeApp = (id: string, status: string) => ({
      id,
      status,
      name: `App ${id}`,
      email: `${id}@t.com`,
      track: "builder",
      diagnostics: {
        hasIdea: true,
        talkedToUsers: false,
        hasProduct: false,
        hasRealUsers: false,
      },
      whyBuffaloProjects: "test",
      submittedAt: "2026-03-01",
    });

    const allApps = [
      makeApp("1", "pending"),
      makeApp("2", "pending"),
      makeApp("3", "pending"),
      makeApp("4", "accepted"),
      makeApp("5", "accepted"),
      makeApp("6", "accepted"),
      makeApp("7", "accepted"),
      makeApp("8", "accepted"),
      makeApp("9", "rejected"),
      makeApp("10", "rejected"),
      makeApp("11", "rejected"),
    ];

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/api/admin/verify")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ isAdmin: true }),
        });
      }
      if (url.includes("status=all")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ applications: allApps }),
        });
      }
      if (url.includes("status=pending")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              applications: allApps.filter((a) => a.status === "pending"),
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ applications: [] }),
      });
    }) as unknown as typeof fetch;

    render(<AdminDashboard />);

    // Wait for dashboard to fully render with applications data
    // The counts grid appears under the "applications" tab
    await waitFor(
      () => {
        // Counts should appear as bold text: 3 pending, 5 accepted, 3 rejected
        expect(screen.getByText("App 1")).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    // The stats grid renders 3 count boxes
    const statBoxes = document.querySelectorAll(".text-2xl.font-bold");
    expect(statBoxes.length).toBeGreaterThanOrEqual(3);
    const countTexts = Array.from(statBoxes).map((el) => el.textContent);
    expect(countTexts).toContain("3"); // pending
    expect(countTexts).toContain("5"); // accepted
    expect(countTexts).toContain("3"); // rejected
  });

  // ─── 10. All Tab Buttons Rendered ─────────────────────────────────────

  it("renders all six tab buttons", async () => {
    mockFetchResponses();

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("applications")).toBeInTheDocument();
    });

    const expectedTabs = [
      "applications",
      "info-sessions",
      "mentors",
      "builders",
      "pods",
      "opportunities",
    ];

    for (const tabName of expectedTabs) {
      const tabButton = screen.getByText(tabName);
      expect(tabButton).toBeInTheDocument();
      expect(tabButton.tagName).toBe("BUTTON");
    }
  });

  // ─── 11. Tab Switching — Mentors ──────────────────────────────────────

  it("mentors tab shows empty state when no mentors", async () => {
    mockFetchResponses({
      "/api/admin/mentors": { mentors: [] },
    });

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("mentors")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("mentors"));

    await waitFor(() => {
      expect(screen.getByText("No mentor signups yet.")).toBeInTheDocument();
    });
  });

  // ─── 12. Tab Switching — Builders ─────────────────────────────────────

  it("builders tab shows builder list", async () => {
    mockFetchResponses({
      "/api/admin/builders": [
        {
          uid: "b1",
          name: "Alice Builder",
          handle: "alice",
          email: "alice@test.com",
          track: "builder",
          role: "member",
          mode: "cohort",
          currentWeek: 3,
          tags: ["react"],
          projectTitle: "My Startup",
        },
      ],
    });

    render(<AdminDashboard />);

    await waitFor(() => {
      expect(screen.getByText("builders")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("builders"));

    await waitFor(() => {
      expect(screen.getByText("Alice Builder")).toBeInTheDocument();
    });
    expect(screen.getByText("My Startup")).toBeInTheDocument();
  });

  // ─── 13. No User — Stays in Loading ──────────────────────────────────

  it("does not call admin verify when no user is present", () => {
    mockAuthStore.user = null as unknown as { uid: string; email: string };
    global.fetch = vi.fn() as unknown as typeof fetch;

    render(<AdminDashboard />);

    // Should show checking state since isAdmin is null and no user triggers checkAdmin
    expect(screen.getByText("Checking access...")).toBeInTheDocument();

    // Verify was never called because user is null
    const fetchCalls = (
      global.fetch as ReturnType<typeof vi.fn>
    ).mock.calls.filter(
      (call: unknown[]) =>
        typeof call[0] === "string" &&
        (call[0] as string).includes("/api/admin/verify"),
    );
    expect(fetchCalls).toHaveLength(0);
  });

  // ─── 14. Filter Buttons Switch Application List ───────────────────────

  it("filter buttons change the active filter state", async () => {
    mockFetchResponses();

    render(<AdminDashboard />);

    // Wait for dashboard to be fully rendered
    await waitFor(() => {
      expect(screen.getByText("applications")).toBeInTheDocument();
    });

    // The filter buttons are: all, pending, accepted, rejected
    // Default filter is "pending" — it should have active styling
    const filterButtons = ["all", "pending", "accepted", "rejected"];
    for (const f of filterButtons) {
      const buttons = screen.getAllByText(f);
      // At least one button exists for each filter
      expect(buttons.length).toBeGreaterThan(0);
    }

    // Click "accepted" filter
    const acceptedButtons = screen.getAllByText("accepted");
    fireEvent.click(acceptedButtons[acceptedButtons.length - 1]);

    // Verify fetch was called with status=accepted
    await waitFor(() => {
      const fetchCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const hasAccepted = fetchCalls.some(
        (call: unknown[]) =>
          typeof call[0] === "string" &&
          (call[0] as string).includes("status=accepted"),
      );
      expect(hasAccepted).toBe(true);
    });
  });
});

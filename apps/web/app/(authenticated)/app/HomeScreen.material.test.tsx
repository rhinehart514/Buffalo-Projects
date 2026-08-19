import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomeScreen } from "./HomeScreen";
import { useAppData } from "./hooks/useAppData";

const navigationMocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  newProjectModal: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => navigationMocks.searchParams,
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("./hooks/useAppData", () => ({
  useAppData: vi.fn(),
}));

vi.mock("./components/NewProjectModal", () => ({
  NewProjectModal: (props: { open: boolean; initialValue?: string }) => {
    navigationMocks.newProjectModal(props);
    return null;
  },
}));

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: {
      getIdToken: vi.fn().mockResolvedValue("test-token"),
    },
  }),
  // HomeScreen now pulls in useAuthStore → firebaseAuth, which subscribes via
  // onAuthStateChanged at construction; provide a no-op unsubscribe.
  onAuthStateChanged: vi.fn(() => vi.fn()),
}));

const mockedUseAppData = vi.mocked(useAppData);
let fetchData: ReturnType<typeof vi.fn>;

describe("App HomeScreen project-centric record", () => {
  beforeEach(() => {
    fetchData = vi.fn();
    navigationMocks.searchParams = new URLSearchParams();
    navigationMocks.newProjectModal.mockClear();
    // Drive the desktop layout so expand-in-place renders inline.
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({ entry: { id: "entry-2" } }),
        }),
      ),
    );

    mockedUseAppData.mockReturnValue({
      viewState: "ready",
      setViewState: vi.fn(),
      builder: {
        uid: "builder-1",
        handle: "jordan",
        name: "Jordan Builder",
        email: "jordan@example.com",
        hasApiKey: true,
        githubUsername: "jordan",
        privacy: "public",
        createdAt: new Date("2026-05-01T12:00:00Z"),
        lastActiveAt: new Date("2026-05-12T12:00:00Z"),
      },
      setBuilder: vi.fn(),
      projects: [
        {
          id: "project-1",
          builderId: "builder-1",
          title: "Campus Launch Kit",
          description: "A shipped tool for campus event teams.",
          privacy: "public",
          curation: "featured",
          projectUrl: "https://campuskit.example",
          projectUrlStatus: "live",
          order: 0,
          createdAt: new Date("2026-05-01T12:00:00Z"),
          lastActiveAt: new Date(),
        },
        {
          id: "project-2",
          builderId: "builder-1",
          title: "Side Experiment",
          description: "A smaller thing I'm still poking at.",
          privacy: "private",
          curation: "foreground",
          order: 1,
          createdAt: new Date("2026-05-03T12:00:00Z"),
          lastActiveAt: new Date(),
        },
      ],
      setProjects: vi.fn(),
      vouches: [],
      workEntries: [
        {
          id: "entry-1",
          builderId: "builder-1",
          projectId: "project-1",
          source: "mcp",
          title: "Shipped the source dock",
          annotation: "Added source health to the work record.",
          visibility: "public",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      workHeatMap: [],
      fetchData,
      refreshAgo: "Updated just now",
    });
  });

  it("carries a Map question into private Project creation", async () => {
    navigationMocks.searchParams = new URLSearchParams({
      new: "1",
      from: "map",
      draft: "Find beginner-friendly ways to learn AI in Buffalo",
    });

    render(<HomeScreen />);

    await waitFor(() =>
      expect(navigationMocks.newProjectModal).toHaveBeenLastCalledWith(
        expect.objectContaining({
          open: true,
          initialValue: "Find beginner-friendly ways to learn AI in Buffalo",
        }),
      ),
    );
  });

  it("opens on the focal work, not a stat grid or a work-log stream", () => {
    render(<HomeScreen />);

    // The studio opens on ONE monumental focal — the strongest project, as the
    // featured RecordCard — not the old "Your record" header over a stat grid.
    expect(screen.getByText("Featured work")).toBeInTheDocument();
    // The focal is the explicitly-featured project, rendered as the focal title.
    expect(
      screen.getByRole("heading", { level: 2, name: "Campus Launch Kit" }),
    ).toBeInTheDocument();
    // The identity ribbon names the builder, quietly, above the focal (the
    // focal's owner provenance names them too, so allow more than one).
    expect(screen.getAllByText("Jordan Builder").length).toBeGreaterThanOrEqual(
      1,
    );
    // The foreground project still follows in the list below.
    expect(screen.getByText("Side Experiment")).toBeInTheDocument();
    // The focal is NOT rendered twice — it does not appear in the list's
    // "Featured" slot below (that slot is dropped when the focal owns it).
    expect(screen.queryByText("Featured")).not.toBeInTheDocument();
    // The public-page link points at the builder's handle.
    expect(
      screen
        .getAllByRole("link", { name: /Public page/i })
        .some((link) => link.getAttribute("href") === "/b/jordan"),
    ).toBe(true);
    expect(screen.queryByLabelText("Your cohort")).not.toBeInTheDocument();
    expect(screen.queryByText(/application/i)).not.toBeInTheDocument();
  });

  it("expands a project in place into its detail panel", async () => {
    render(<HomeScreen />);

    fireEvent.click(
      screen.getByRole("button", { name: /Expand Side Experiment/ }),
    );

    // The expanded detail panel surfaces its tending sections.
    await waitFor(() => {
      expect(screen.getByText("Work log")).toBeInTheDocument();
    });
    expect(screen.getByText("Visibility")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Edit title & description/ }),
    ).toBeInTheDocument();
  });

  it("logs a quick update from the demoted composer", async () => {
    render(<HomeScreen />);

    fireEvent.focus(screen.getByLabelText("Log a quick update"));
    fireEvent.change(screen.getByLabelText("Log a quick update"), {
      target: { value: "Shipped the quick composer" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Log work/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/work-entries",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
        }),
      );
    });
    expect(fetchData).toHaveBeenCalled();
  });
});

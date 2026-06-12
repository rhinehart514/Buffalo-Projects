import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomeScreen } from "./HomeScreen";
import { useAppData } from "./hooks/useAppData";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("./hooks/useAppData", () => ({
  useAppData: vi.fn(),
}));

vi.mock("./components/NewProjectModal", () => ({
  NewProjectModal: () => null,
}));

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: {
      getIdToken: vi.fn().mockResolvedValue("test-token"),
    },
  }),
}));

const mockedUseAppData = vi.mocked(useAppData);
let fetchData: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;

describe("App HomeScreen material workspace", () => {
  beforeEach(() => {
    fetchData = vi.fn();
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    // Drive the desktop two-pane layout so the inspector renders inline
    // (the mobile branch renders it inside a vaul drawer portal).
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
      vi.fn((input) => {
        const url = String(input);
        if (url.includes("/api/builder/me/vouch-tokens")) {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              token: "vouch-token",
              url: "https://buffaloprojects.com/vouch/vouch-token",
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: async () => ({ entry: { id: "entry-2" } }),
        });
      }),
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
      projects: [
        {
          id: "project-1",
          builderId: "builder-1",
          title: "Campus Launch Kit",
          description: "A shipped tool for campus event teams.",
          privacy: "private",
          order: 0,
          createdAt: new Date("2026-05-01T12:00:00Z"),
          lastActiveAt: new Date(),
        },
      ],
      vouches: [],
      workEntries: [
        {
          id: "entry-1",
          builderId: "builder-1",
          projectId: "project-1",
          source: "mcp",
          title: "Shipped the source dock",
          annotation: "Added source health to the work record.",
          visibility: "private",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      workHeatMap: [
        {
          dateKey: "2026-05-30",
          total: 3,
          sources: {
            github: 1,
            mcp: 1,
            cli: 0,
            manual: 1,
            artifact: 0,
          },
        },
      ],
      fetchData,
      lastRefreshed: new Date(),
      refreshAgo: "Updated just now",
    });
  });

  it("renders the record hero, real source dock, and mobile action layer", () => {
    render(<HomeScreen />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Your work" }),
    ).toBeInTheDocument();
    // Young workspace (one entry, one active day) leads with the record as an
    // object, not an empty contribution graph — the graph is gated until a
    // real cadence exists.
    expect(screen.getByText("Your record")).toBeInTheDocument();
    expect(
      screen.getAllByText("Campus Launch Kit").length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(
        "Your activity graph appears here once you've logged across a few days.",
      ),
    ).toBeInTheDocument();
    // Sources moved to clean Linear-style rows in the rail.
    expect(screen.getByText("Sources")).toBeInTheDocument();
    expect(screen.getByText("MCP")).toBeInTheDocument();
    expect(screen.getAllByText("Connected").length).toBeGreaterThanOrEqual(2);
    // "CLI" now appears both as a source-filter chip and in the source list.
    // No CLI entries in the mock, so the row offers install — never a fake
    // "Connected" off the API key, and no stale "Soon" (the CLI is live).
    expect(screen.getAllByText("CLI").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(
        "Install buffalo-projects and log work from your terminal.",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText("This week").length).toBeGreaterThanOrEqual(1);
    // The entry shows in both the record timeline and the live-tail feed, so
    // assert presence (>= 1) rather than a single element.
    expect(
      screen.getAllByText("Shipped the source dock").length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen
        .getAllByRole("link", { name: /Public page/i })
        .some((link) => link.getAttribute("href") === "/b/jordan"),
    ).toBe(true);
  }, 30_000);

  it("logs work from the hub composer", async () => {
    render(<HomeScreen />);

    // The composer expands its supporting controls once the field is focused.
    fireEvent.focus(screen.getByLabelText("What shipped or changed?"));
    fireEvent.change(screen.getByLabelText("What shipped or changed?"), {
      target: { value: "Shipped the work composer" },
    });
    fireEvent.change(screen.getByLabelText("Notes"), {
      target: { value: "The work log is now the primary action." },
    });
    fireEvent.change(screen.getByLabelText("Project"), {
      target: { value: "project-1" },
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
          body: JSON.stringify({
            title: "Shipped the work composer",
            annotation: "The work log is now the primary action.",
            projectId: "project-1",
            visibility: "private",
          }),
        }),
      );
    });
    expect(fetchData).toHaveBeenCalled();
  }, 30_000);

  it("updates work entry visibility from the inspector", async () => {
    render(<HomeScreen />);

    // Select the log row → the inspector reveals its actions.
    fireEvent.click(
      screen.getByRole("button", { name: /Shipped the source dock/ }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: 'Make "Shipped the source dock" public',
      }),
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/work-entries/entry-1",
        expect.objectContaining({
          method: "PATCH",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
          body: JSON.stringify({ visibility: "public" }),
        }),
      );
    });
    expect(fetchData).toHaveBeenCalled();
  }, 30_000);

  it("edits a work entry from the inspector", async () => {
    render(<HomeScreen />);

    fireEvent.click(
      screen.getByRole("button", { name: /Shipped the source dock/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Work entry"), {
      target: { value: "Shipped the work ledger" },
    });
    const notesFields = screen.getAllByLabelText("Notes");
    fireEvent.change(notesFields[notesFields.length - 1]!, {
      target: { value: "Polished the logged-work operating surface." },
    });
    const projectFields = screen.getAllByLabelText("Project");
    fireEvent.change(projectFields[projectFields.length - 1]!, {
      target: { value: "" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/work-entries/entry-1",
        expect.objectContaining({
          method: "PATCH",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
          body: JSON.stringify({
            title: "Shipped the work ledger",
            annotation: "Polished the logged-work operating surface.",
            projectId: null,
          }),
        }),
      );
    });
    expect(fetchData).toHaveBeenCalled();
  }, 30_000);

  it("creates and copies a project vouch link from the inspector", async () => {
    render(<HomeScreen />);

    fireEvent.click(
      screen.getByRole("button", { name: /Shipped the source dock/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Request vouch" }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/me/vouch-tokens",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
          body: JSON.stringify({
            projectId: "project-1",
            note: "Can you vouch for this work: Shipped the source dock",
          }),
        }),
      );
    });
    expect(writeText).toHaveBeenCalledWith(
      "https://buffaloprojects.com/vouch/vouch-token",
    );
  }, 30_000);
});

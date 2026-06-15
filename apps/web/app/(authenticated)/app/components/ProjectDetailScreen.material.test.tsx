import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectDetailScreen } from "./ProjectDetailScreen";

const routerMocks = vi.hoisted(() => ({
  replace: vi.fn(),
}));

const authStoreState = vi.hoisted(() => ({
  user: { uid: "builder-1", email: "jordan@example.com" },
  loading: false,
}));

let writeText: ReturnType<typeof vi.fn>;

function installClipboardMock() {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    configurable: true,
    writable: true,
    value: { writeText },
  });
}

vi.mock("next/navigation", () => ({
  useRouter: () => routerMocks,
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => authStoreState,
}));

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: {
      getIdToken: vi.fn().mockResolvedValue("token"),
    },
  }),
}));

describe("ProjectDetailScreen material inspector", () => {
  beforeEach(() => {
    routerMocks.replace.mockClear();
    writeText = vi.fn().mockResolvedValue(undefined);
    installClipboardMock();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.includes("/api/builder/projects/project-1")) {
          return Response.json({
            project: {
              id: "project-1",
              builderId: "builder-1",
              slug: "campus-launch-kit",
              title: "Campus Launch Kit",
              description: "A shipped tool for campus event teams.",
              privacy: "private",
              stage: "building",
              githubRepoUrl: "https://github.com/buffalo/campus-launch-kit",
              projectUrl: "https://campus.example.com",
              order: 0,
              createdAt: "2026-05-01T12:00:00Z",
              lastActiveAt: "2026-05-12T12:00:00Z",
            },
          });
        }

        if (url.includes("/api/builder/work-entries/") && method === "PATCH") {
          return Response.json({ ok: true });
        }

        if (url.includes("/api/builder/work-entries")) {
          return Response.json({
            entries: [
              {
                id: "entry-1",
                builderId: "builder-1",
                projectId: "project-1",
                source: "mcp",
                title: "Shipped the material inspector",
                visibility: "private",
                createdAt: "2026-05-31T12:00:00Z",
                updatedAt: "2026-05-31T12:00:00Z",
              },
              {
                id: "entry-2",
                builderId: "builder-1",
                projectId: "project-1",
                source: "github_commit",
                title: "Merged GitHub source sync",
                visibility: "private",
                createdAt: "2026-05-30T12:00:00Z",
                updatedAt: "2026-05-30T12:00:00Z",
              },
            ],
          });
        }

        if (url.includes("/api/builder/me/vouch-tokens")) {
          return Response.json({
            url: "https://buffalo.test/vouch/project-token",
          });
        }

        if (url === "/api/builder") {
          return Response.json({
            builder: {
              uid: "builder-1",
              handle: "jordan",
              githubUsername: "jordan",
              hasApiKey: true,
            },
          });
        }

        if (url.includes("/api/github/sync")) {
          return Response.json({ ok: true });
        }

        return Response.json({}, { status: 404 });
      }),
    );
  });

  it("renders the project canvas with record rail, stacked sources, and mobile actions", async () => {
    render(<ProjectDetailScreen projectId="project-1" />);

    await screen.findByRole("heading", { name: "Campus Launch Kit" });
    await screen.findByText("Record");

    expect(screen.getByText("Record")).toBeInTheDocument();
    // The right rail must not grade the work: no "Record strength" rubric,
    // no completion checklist. With a full record there are also no optional
    // "Next steps" left to show.
    expect(screen.queryByText("Record strength")).not.toBeInTheDocument();
    expect(screen.queryByText("Next steps")).not.toBeInTheDocument();
    expect(screen.getByText("Sources")).toBeInTheDocument();
    expect(screen.getByText("Manual")).toBeInTheDocument();
    expect(screen.getByText("MCP")).toBeInTheDocument();
    expect(screen.getByText("GitHub")).toBeInTheDocument();
    expect(screen.getAllByText("Connected").length).toBeGreaterThanOrEqual(3);
    expect(
      screen.getByText("Shipped the material inspector"),
    ).toBeInTheDocument();
    expect(screen.getByText("Merged GitHub source sync")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "MCP 1" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "GitHub 1" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /Publish/i }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/projects/project-1",
        expect.objectContaining({
          headers: { Authorization: "Bearer token" },
        }),
      );
    });

    // Auto-sync fires once on open for a GitHub-connected project, so recent
    // pushes log without clicking Sync.
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/github/sync",
        expect.objectContaining({ method: "POST" }),
      );
    });
  }, 30_000);

  it("filters the project work log by source", async () => {
    const user = userEvent.setup();

    render(<ProjectDetailScreen projectId="project-1" />);

    await screen.findByText("Shipped the material inspector");
    expect(screen.getByText("Merged GitHub source sync")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "GitHub 1" }));

    expect(screen.getByText("Merged GitHub source sync")).toBeInTheDocument();
    expect(
      screen.queryByText("Shipped the material inspector"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "GitHub 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "MCP 1" }));

    expect(
      screen.getByText("Shipped the material inspector"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Merged GitHub source sync"),
    ).not.toBeInTheDocument();
  }, 30_000);

  it("updates a project work entry inline", async () => {
    const user = userEvent.setup();

    render(<ProjectDetailScreen projectId="project-1" />);

    await screen.findByText("Shipped the material inspector");
    await user.click(
      screen.getByRole("button", {
        name: 'Edit "Shipped the material inspector"',
      }),
    );
    await user.clear(screen.getByLabelText("Work entry"));
    await user.type(screen.getByLabelText("Work entry"), "Updated project log");
    await user.type(screen.getByLabelText("Notes"), "Added source detail.");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/work-entries/entry-1",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({
            title: "Updated project log",
            annotation: "Added source detail.",
            projectId: "project-1",
          }),
        }),
      );
    });
  }, 30_000);

  it("updates project work entry visibility from the row", async () => {
    const user = userEvent.setup();

    render(<ProjectDetailScreen projectId="project-1" />);

    await screen.findByText("Shipped the material inspector");
    await user.click(
      screen.getByRole("button", {
        name: 'Make "Shipped the material inspector" public',
      }),
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/work-entries/entry-1",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ visibility: "public" }),
        }),
      );
    });
  }, 30_000);

  it("creates and copies a vouch link from a project work row", async () => {
    const user = userEvent.setup();
    installClipboardMock();

    render(<ProjectDetailScreen projectId="project-1" />);

    await screen.findByText("Shipped the material inspector");
    await user.click(
      screen.getByRole("button", {
        name: 'Request vouch for "Shipped the material inspector"',
      }),
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/builder/me/vouch-tokens",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            projectId: "project-1",
            note: "Can you vouch for this work: Shipped the material inspector",
          }),
        }),
      );
      expect(writeText).toHaveBeenCalledWith(
        "https://buffalo.test/vouch/project-token",
      );
    });
  }, 30_000);
});

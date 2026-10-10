import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { HomeScreen } from "./HomeScreen";
import { useAppData } from "./hooks/useAppData";

const navigationMocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  newProjectModal: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => navigationMocks.searchParams,
  useRouter: () => ({ push: navigationMocks.push }),
}));

vi.mock("./hooks/useAppData", () => ({
  useAppData: vi.fn(),
}));

vi.mock("./components/NewProjectModal", () => ({
  NewProjectModal: (props: {
    open: boolean;
    initialValue?: string;
    onCreated: (id: string) => void;
  }) => {
    navigationMocks.newProjectModal(props);
    return props.open ? (
      <button onClick={() => props.onCreated("created-project")}>
        Finish creation
      </button>
    ) : null;
  },
}));

const mockedUseAppData = vi.mocked(useAppData);
let fetchData: ReturnType<typeof vi.fn>;
const request = vi.spyOn(globalThis, "fetch");
afterAll(() => request.mockRestore());

describe("App HomeScreen Project index", () => {
  beforeEach(() => {
    request.mockImplementation(async (input) =>
      Response.json(
        String(input).includes("vouch-tokens")
          ? { tokens: [] }
          : String(input).includes("/briefs")
            ? { matches: [] }
            : { engagements: [], data: [] },
      ),
    );
    fetchData = vi.fn();
    navigationMocks.searchParams = new URLSearchParams();
    navigationMocks.newProjectModal.mockClear();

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
          privacy: "public",
          curation: "featured",
          projectUrl: "https://campuskit.example",
          projectUrlStatus: "live",
          order: 0,
          createdAt: new Date("2026-05-01T12:00:00Z"),
          lastActiveAt: new Date("2026-05-12T12:00:00Z"),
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
          lastActiveAt: new Date("2026-05-11T12:00:00Z"),
        },
      ],
      workEntries: [
        {
          id: "entry-1",
          builderId: "builder-1",
          projectId: "project-1",
          source: "mcp",
          title: "Shipped the source dock",
          annotation: "Added source health to the work record.",
          visibility: "public",
          dateKey: "2026-05-12",
          occurredAt: new Date("2026-05-12T12:00:00Z"),
          createdAt: new Date("2026-05-12T12:00:00Z"),
        },
      ],
      fetchData,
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

  it("keeps the creation intent until the workspace is ready", async () => {
    const ready = mockedUseAppData();
    navigationMocks.searchParams = new URLSearchParams({ new: "1" });
    mockedUseAppData.mockReturnValue({ ...ready, viewState: "loading" });
    const replace = vi.spyOn(window.history, "replaceState");
    const view = render(<HomeScreen />);
    expect(replace).not.toHaveBeenCalled();
    mockedUseAppData.mockReturnValue(ready);
    view.rerender(<HomeScreen />);
    await waitFor(() =>
      expect(screen.getByText("Finish creation")).toBeInTheDocument(),
    );
    expect(replace).toHaveBeenCalledWith({}, "", "/app");
    replace.mockRestore();
  });

  it("is a Project index with recent work, not a second editor", () => {
    render(<HomeScreen />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Home" }),
    ).toBeInTheDocument();
    const campusLinks = screen.getAllByRole("link", {
      name: /Campus Launch Kit/,
    });
    expect(campusLinks).toHaveLength(3);
    expect(
      campusLinks.every((link) =>
        link.getAttribute("href")?.startsWith("/app/project-1"),
      ),
    ).toBe(true);
    expect(
      screen.getByRole("link", { name: /Side Experiment/ }),
    ).toHaveAttribute("href", "/app/project-2");
    expect(screen.getByText("Shipped the source dock")).toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();
    expect(screen.queryByText("Featured work")).not.toBeInTheDocument();
    expect(screen.queryByText("Quick log")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Preview/ }),
    ).not.toBeInTheDocument();
  });

  it("keeps organization waiting work and the room available before builder setup", () => {
    mockedUseAppData.mockReturnValue({
      ...mockedUseAppData(),
      viewState: "not-builder",
      builder: null,
    });
    render(<HomeScreen />);
    expect(
      screen.getByRole("heading", { name: "Waiting on you" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Room", exact: true }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Add your builder profile" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Project briefs for you" }),
    ).not.toBeInTheDocument();
  });

  it("provides a separate Projects index without Home waiting items", () => {
    render(<HomeScreen projectsOnly />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Projects" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Waiting on you" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "This week" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Side Experiment/ }),
    ).toHaveAttribute("href", "/app/project-2");
  });

  it("makes the weekly room and its real signup path findable", () => {
    render(<HomeScreen />);
    expect(
      screen.getByRole("heading", { name: "Room", exact: true }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "About the Tuesday room" }),
    ).toHaveAttribute("href", "/cohorts/october-13");
    expect(
      screen.getByRole("link", { name: "Join the cohort" }),
    ).toHaveAttribute("href", "/cohorts/interest");
  });

  it("links this week’s work to the editable Project Log", () => {
    render(<HomeScreen />);
    expect(
      screen.getByRole("link", {
        name: /Log what you did in Campus Launch Kit/,
      }),
    ).toHaveAttribute("href", "/app/project-1?section=record");
  });

  it("continues directly into the created Project", async () => {
    render(<HomeScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Add project" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Finish creation" }),
    );
    expect(navigationMocks.push).toHaveBeenCalledWith("/app/created-project");
    expect(fetchData).toHaveBeenCalledOnce();
  });

  it("keeps Project creation on the index", async () => {
    render(<HomeScreen />);

    fireEvent.click(screen.getByRole("button", { name: "Add project" }));

    await waitFor(() =>
      expect(navigationMocks.newProjectModal).toHaveBeenLastCalledWith(
        expect.objectContaining({ open: true }),
      ),
    );
  });
  it("filters projects by their description and clears the search", () => {
    render(<HomeScreen />);
    fireEvent.change(screen.getByRole("textbox", { name: "Find a project" }), {
      target: { value: "smaller thing" },
    });
    expect(screen.getByRole("link", { name: /Side Experiment/ })).toBeVisible();
    expect(
      screen.queryByText("A shipped tool for campus event teams."),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(
      screen.getByText("A shipped tool for campus event teams."),
    ).toBeVisible();
  });
  it("offers one creation action for an empty collection and hides empty activity", () => {
    mockedUseAppData.mockReturnValue({
      ...mockedUseAppData(),
      projects: [],
      workEntries: [],
    });
    render(<HomeScreen />);
    expect(
      screen.getByRole("button", { name: "Add your first project" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Add project", exact: true }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Recent work" }),
    ).not.toBeInTheDocument();
  });
  it("does not present an API failure as an empty collection", () => {
    mockedUseAppData.mockReturnValue({
      ...mockedUseAppData(),
      projects: [],
      projectsError: true,
    });
    render(<HomeScreen />);
    expect(screen.getByText("Your projects couldn’t load")).toBeVisible();
    expect(
      screen.queryByText("Start with what you have."),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Try again", exact: true }),
    );
    expect(fetchData).toHaveBeenCalledOnce();
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { ProjectWorkspace } from "./ProjectWorkspace";
import { useAppData } from "../hooks/useAppData";

import { mockAuth } from "@/test/setup/firebase-mocks";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  searchParams: new URLSearchParams(),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The authored surface receives route navigation through Next's client hook.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push }),
  useSearchParams: () => navigation.searchParams,
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- This focused surface test supplies an already-authorized application read without exercising HTTP.
vi.mock("../hooks/useAppData", () => ({ useAppData: vi.fn() }));

const mockedUseAppData = vi.mocked(useAppData);
const originalAuthUser = mockAuth.currentUser;
const fetchSpy = vi.fn<typeof fetch>();
const httpSpy = vi
  .spyOn(globalThis, "fetch")
  .mockImplementation((input, init) =>
    String(input).startsWith("/api/building/engagements")
      ? Promise.resolve(Response.json({ engagements: [] }))
      : fetchSpy(input, init),
  );

// The workspace also reads the Project brief for the Goals view; these tests
// count only the record and Project-detail requests they exercise.
function workspaceCalls() {
  return fetchSpy.mock.calls.filter(
    ([input]) =>
      !String(input).startsWith("/api/project-model/brief") &&
      !String(input).startsWith("/api/projects/"),
  );
}

const project = {
  id: "project-1",
  builderId: "owner-1",
  title: "Neighborhood tool",
  description: "A private Project",
  slug: "neighborhood-tool",
  currentAsk: "Find two pilot organizations",
  privacy: "private" as const,
  projectUrl: "https://example.com/neighborhood-tool/",
  githubRepoUrl: "https://github.com/example/neighborhood-tool/",
  order: 0,
  createdAt: new Date("2026-08-01T12:00:00.000Z"),
  lastActiveAt: new Date("2026-08-30T12:00:00.000Z"),
};
const entry = {
  id: "entry-1",
  builderId: "owner-1",
  projectId: "project-1",
  source: "manual" as const,
  title: "Tested the first flow",
  visibility: "private" as const,
  dateKey: "2026-08-30",
  occurredAt: new Date("2026-08-30T11:00:00.000Z"),
  createdAt: new Date("2026-08-30T11:01:00.000Z"),
  evidenceLinks: ["https://example.com/neighborhood-tool/evidence"],
};

function appData(
  viewerId: string,
  collaborator = false,
  viewState: "loading" | "ready" | "error" = "ready",
  fetchData = vi.fn(),
) {
  return {
    viewState,
    setViewState: vi.fn(),
    builder: {
      uid: viewerId,
      name: "Jordan Builder",
      handle: "jordan",
      email: "jordan@example.com",
      privacy: "private" as const,
    },
    projects:
      viewState === "ready"
        ? [
            collaborator
              ? { ...project, collaboratorIds: [viewerId] }
              : { ...project, builderId: viewerId },
          ]
        : [],
    workEntries: [entry],
    fetchData,
  };
}

describe("ProjectWorkspace authored Work surface", () => {
  beforeEach(() => {
    navigation.push.mockClear();
    // Most cases exercise the Project Log; Status has its own cases below.
    navigation.searchParams = new URLSearchParams("section=record");
    mockedUseAppData.mockReset();
    fetchSpy.mockReset();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "session-token"),
    };
  });

  afterEach(() => {
    mockAuth.currentUser = originalAuthUser;
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  afterAll(() => {
    httpSpy.mockRestore();
  });

  it("makes the Project sections findable and keeps the vouch request in its section", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));

    render(<ProjectWorkspace projectId="project-1" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Neighborhood tool" }),
    ).toBeVisible();
    expect(screen.getAllByText("Tested the first flow")).toHaveLength(2);
    expect(
      screen.getByRole("tablist", { name: "Project sections" }),
    ).toBeVisible();
    expect(screen.getByRole("tab", { name: "Project Log" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Asks" }));
    expect(screen.getByText(project.currentAsk)).toBeVisible();
    expect(screen.getByRole("button", { name: "Edit ask" })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Organizations" }));
    expect(
      screen.getByRole("heading", { name: "Organizations" }),
    ).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Vouches" }));
    expect(screen.queryByRole("button", { name: "File" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Screenshot" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Request vouch" })).toBeNull();
    expect(screen.queryByText("What can wait")).toBeNull();
    // The live vouch request replaces the old dead link for owners.
    expect(
      screen.getByRole("button", { name: "Ask for a vouch" }),
    ).toBeVisible();
  });

  it("renders collaborator reads without owner mutation controls", () => {
    mockedUseAppData.mockReturnValue(appData("collaborator-1", true));

    render(<ProjectWorkspace projectId="project-1" />);

    expect(
      screen.getByText(
        "You can read this Project. A Project Owner or co-owner controls changes and publication.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Edit project" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    // Collaborators log members-only updates; they never publish.
    expect(screen.getByLabelText("Who can see this update")).toHaveValue(
      "project",
    );
    expect(
      screen.queryByRole("button", { name: "Ask for a vouch" }),
    ).toBeNull();
  });

  it("keeps a draft log entry while visiting relationship sections", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    const user = userEvent.setup();
    render(<ProjectWorkspace projectId="project-1" />);
    await user.type(
      screen.getByRole("textbox", { name: "Add to record" }),
      "An unfinished update",
    );
    await user.click(screen.getByRole("tab", { name: "Vouches" }));
    await user.click(screen.getByRole("button", { name: "Ask for a vouch" }));
    await user.type(
      screen.getByLabelText("Note for your witness (optional)"),
      "About the demo",
    );
    await user.click(screen.getByRole("tab", { name: "Project Log" }));
    expect(screen.getByRole("textbox", { name: "Add to record" })).toHaveValue(
      "An unfinished update",
    );
    await user.click(screen.getByRole("tab", { name: "Vouches" }));
    expect(
      screen.getByLabelText("Note for your witness (optional)"),
    ).toHaveValue("About the demo");
  });

  it("shows collaborator relationship sections without mutation controls", async () => {
    mockedUseAppData.mockReturnValue(appData("collaborator-1", true));
    const user = userEvent.setup();
    render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("tab", { name: "Asks" }));
    expect(screen.getByText(project.currentAsk)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Edit ask" })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Vouches" }));
    expect(
      screen.getByText(/A Project Owner or co-owner can request a vouch/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Ask for a vouch" }),
    ).toBeNull();
  });

  it("opens a linked section and responds when its URL selection changes", () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    navigation.searchParams = new URLSearchParams("section=organizations");
    const { rerender } = render(<ProjectWorkspace projectId="project-1" />);
    expect(screen.getByRole("tab", { name: "Organizations" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    navigation.searchParams = new URLSearchParams("section=vouches");
    rerender(<ProjectWorkspace projectId="project-1" />);
    expect(
      screen.getByRole("button", { name: "Ask for a vouch" }),
    ).toBeVisible();
    navigation.searchParams = new URLSearchParams("section=log");
    rerender(<ProjectWorkspace projectId="project-1" />);
    expect(screen.getByRole("tab", { name: "Project Log" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    navigation.searchParams = new URLSearchParams("section=unknown");
    rerender(<ProjectWorkspace projectId="project-1" />);
    expect(screen.getByRole("tab", { name: "Status" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("falls back to Project Log when a linked Goals section is unavailable", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    navigation.searchParams = new URLSearchParams("section=goals");
    fetchSpy.mockResolvedValue(
      Response.json({ error: "Not enabled" }, { status: 403 }),
    );
    render(<ProjectWorkspace projectId="project-1" />);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    expect(screen.queryByRole("tab", { name: "Goals" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Project Log" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("shows a loading status while the Project read is pending", () => {
    mockedUseAppData.mockReturnValue(appData("owner-1", false, "loading"));

    render(<ProjectWorkspace projectId="project-1" />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading Project…")).toBeVisible();
  });

  it("shows a retry action after the Project read exhausts retries", () => {
    vi.useFakeTimers();
    const firstFetchData = vi.fn();
    mockedUseAppData.mockReturnValue(
      appData("owner-1", false, "error", firstFetchData),
    );
    const { rerender } = render(<ProjectWorkspace projectId="project-1" />);

    let latestFetchData = firstFetchData;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      latestFetchData = vi.fn();
      mockedUseAppData.mockReturnValue(
        appData("owner-1", false, "error", latestFetchData),
      );
      rerender(<ProjectWorkspace projectId="project-1" />);
    }

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn’t load this project",
    );
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toBeVisible();

    fireEvent.click(retry);
    expect(latestFetchData).toHaveBeenCalledOnce();
  });

  it("lets an owner edit and save Project details", async () => {
    const data = appData("owner-1");
    mockedUseAppData.mockReturnValue(data);
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));
    const user = userEvent.setup();

    render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("button", { name: "Edit project" }));
    await user.clear(screen.getByLabelText("Project name"));
    await user.type(screen.getByLabelText("Project name"), "Updated Project");
    await user.clear(screen.getByLabelText("Description"));
    await user.type(
      screen.getByLabelText("Description"),
      "Updated description",
    );
    await user.click(screen.getByRole("button", { name: "Save Project" }));

    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/builder/projects/project-1",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          title: "Updated Project",
          description: "Updated description",
        }),
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Edit Project details" }),
      ).not.toBeInTheDocument(),
    );
    expect(data.fetchData).toHaveBeenCalledOnce();
  });

  it("keeps Project editing open when saving details fails", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    fetchSpy.mockResolvedValue(new Response(null, { status: 500 }));
    const user = userEvent.setup();

    render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("button", { name: "Edit project" }));
    await user.click(screen.getByRole("button", { name: "Save Project" }));

    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(
      screen.getByRole("region", { name: "Edit Project details" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Save Project" })).toBeVisible();
  });

  it("publishes a private Project and refreshes the workspace", async () => {
    const data = appData("owner-1");
    mockedUseAppData.mockReturnValue(data);
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));

    render(<ProjectWorkspace projectId="project-1" />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/builder/projects/project-1",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ privacy: "public" }),
      }),
    );
    expect(data.fetchData).toHaveBeenCalledOnce();
  });

  it("saves link sharing through the Project API and exposes the returned credential", async () => {
    const data = appData("owner-1");
    mockedUseAppData.mockReturnValue(data);
    fetchSpy.mockImplementation(async () =>
      Response.json({ shareToken: "fixture-project-token" }),
    );
    const user = userEvent.setup();
    const { rerender } = render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("button", { name: "Change sharing" }));
    await user.selectOptions(
      screen.getByLabelText("Who can see this project?"),
      "link",
    );
    await user.click(screen.getByRole("button", { name: "Save Project" }));
    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(JSON.parse(String(workspaceCalls()[0]?.[1]?.body))).toEqual({
      title: project.title,
      description: project.description,
      privacy: "link",
    });
    await waitFor(() => expect(data.fetchData).toHaveBeenCalledOnce());
    mockedUseAppData.mockReturnValue({
      ...data,
      projects: [{ ...project, privacy: "link" }],
    });
    rerender(<ProjectWorkspace projectId="project-1" />);
    const shareLink = screen.getByRole("textbox", {
      name: "Project share link",
    });
    expect(shareLink).toHaveValue(
      `${window.location.origin}/b/jordan/neighborhood-tool?token=fixture-project-token`,
    );
    expect(shareLink).toHaveAttribute("readonly");
    const copy = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Copy project link" }));
    expect(copy).toHaveBeenCalledWith(
      `${window.location.origin}/b/jordan/neighborhood-tool?token=fixture-project-token`,
    );
  });

  it("leaves sharing editable when the saved link credential cannot be confirmed", async () => {
    const data = appData("owner-1");
    mockedUseAppData.mockReturnValue(data);
    fetchSpy.mockResolvedValue(Response.json({}));
    const user = userEvent.setup();
    render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("button", { name: "Change sharing" }));
    await user.selectOptions(
      screen.getByLabelText("Who can see this project?"),
      "link",
    );
    await user.click(screen.getByRole("button", { name: "Save Project" }));
    await waitFor(() => expect(data.fetchData).toHaveBeenCalledOnce());
    expect(
      screen.getByRole("region", { name: "Edit Project details" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("textbox", { name: "Project share link" }),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Save Project" })).toBeEnabled();
  });

  it("preserves an existing encrypted Project sharing choice", async () => {
    const data = appData("owner-1");
    mockedUseAppData.mockReturnValue({
      ...data,
      projects: [{ ...project, privacy: "encrypted" }],
    });
    const user = userEvent.setup();
    render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("button", { name: "Change sharing" }));
    expect(screen.getByLabelText("Who can see this project?")).toHaveValue(
      "encrypted",
    );
    expect(
      screen.getByRole("option", { name: "Only me · encrypted" }),
    ).toBeInTheDocument();
  });

  it("adds a manual record entry and clears the composer", async () => {
    const data = appData("owner-1");
    mockedUseAppData.mockReturnValue(data);
    fetchSpy.mockResolvedValue(new Response(null, { status: 201 }));
    const user = userEvent.setup();

    render(<ProjectWorkspace projectId="project-1" />);
    const composer = screen.getByRole("textbox", { name: "Add to record" });
    await user.type(composer, "Published the onboarding flow");
    await user.click(screen.getByRole("button", { name: "Add to record" }));

    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/builder/work-entries",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          projectId: "project-1",
          source: "manual",
          title: "Published the onboarding flow",
          visibility: "private",
        }),
      }),
    );
    await waitFor(() => expect(composer).toHaveValue(""));
    expect(data.fetchData).toHaveBeenCalledOnce();
  });
  it("saves a current ask with the existing Project update API", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));
    const user = userEvent.setup();
    render(<ProjectWorkspace projectId="project-1" />);
    await user.click(screen.getByRole("tab", { name: "Asks" }));
    await user.click(screen.getByRole("button", { name: "Edit ask" }));
    await user.clear(screen.getByRole("textbox", { name: "Current ask" }));
    await user.type(
      screen.getByRole("textbox", { name: "Current ask" }),
      "A place to test the prototype",
    );
    await user.click(screen.getByRole("button", { name: "Save Project" }));
    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(JSON.parse(String(workspaceCalls()[0]?.[1]?.body))).toEqual({
      title: project.title,
      description: project.description,
      currentAsk: "A place to test the prototype",
    });
  });

  it("keeps Goals available when enabled without displacing the Project Log", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    fetchSpy.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            text: "brief",
            context: {
              reference: { ownerId: "owner-1", projectId: "project-1" },
              title: "Neighborhood tool",
              access: "edit",
              ownerIds: ["owner-1"],
            },
            model: {
              ownerId: "owner-1",
              projectId: "project-1",
              revision: 0,
              ambition: null,
              goals: [],
              parts: [],
              moves: [],
              updatedAt: null,
              updatedBy: null,
            },
            presence: { sessions: [], overlaps: [] },
            tasks: [],
            names: { "owner-1": "Jordan" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    const user = userEvent.setup();

    render(<ProjectWorkspace projectId="project-1" />);

    expect(await screen.findByRole("tab", { name: "Goals" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getByRole("tab", { name: "Project Log" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.click(screen.getByRole("tab", { name: "Goals" }));
    expect(
      screen.getByText("No goals yet — add 1 to 3 with a real number"),
    ).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/project-model/brief?projectId=project-1",
      expect.anything(),
    );

    await user.click(screen.getByRole("tab", { name: "Project Log" }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Project Log" }),
    ).toBeVisible();
  });

  it("retains every ordinary section when Goals is not enabled", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    fetchSpy.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            error: "Project model is not enabled for this account",
          }),
          { status: 403 },
        ),
    );

    render(<ProjectWorkspace projectId="project-1" />);

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    expect(screen.queryByRole("tab", { name: "Goals" })).toBeNull();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Status",
      "Project Log",
      "Asks",
      "Organizations",
      "Vouches",
    ]);
    expect(
      screen.getByRole("heading", { level: 2, name: "Project Log" }),
    ).toBeVisible();
  });

  it("opens on Status, the first section, and reads the Project's status", async () => {
    mockedUseAppData.mockReturnValue(appData("owner-1"));
    navigation.searchParams = new URLSearchParams();
    fetchSpy.mockResolvedValue(
      Response.json({ error: "Project not found" }, { status: 404 }),
    );
    render(<ProjectWorkspace projectId="project-1" />);
    expect(screen.getAllByRole("tab")[0]).toHaveTextContent("Status");
    expect(screen.getByRole("tab", { name: "Status" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/projects/project-1/status",
        expect.anything(),
      ),
    );
  });

  it("logs a collaborator's update for Project members only", async () => {
    mockedUseAppData.mockReturnValue(appData("collaborator-1", true));
    fetchSpy.mockResolvedValue(new Response(null, { status: 201 }));
    const user = userEvent.setup();
    render(<ProjectWorkspace projectId="project-1" />);
    await user.type(
      screen.getByRole("textbox", { name: "Add to record" }),
      "Called the venue",
    );
    await user.click(screen.getByRole("button", { name: "Add to record" }));
    await waitFor(() => expect(workspaceCalls()).toHaveLength(1));
    expect(JSON.parse(String(workspaceCalls()[0]?.[1]?.body))).toEqual({
      projectId: "project-1",
      source: "manual",
      title: "Called the venue",
      visibility: "project",
    });
  });

  it("shows a missing Project after an authorized read completes", () => {
    mockedUseAppData.mockReturnValue({ ...appData("owner-1"), projects: [] });
    render(<ProjectWorkspace projectId="missing-project" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Project not found");
    expect(
      screen.getByRole("link", { name: "Back to your work" }),
    ).toHaveAttribute("href", "/app");
  });
});

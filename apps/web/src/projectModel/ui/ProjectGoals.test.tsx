import { render, screen, waitFor, within } from "@testing-library/react";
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

import type { ProjectBriefView } from "./api";
import { ProjectGoals } from "./ProjectGoals";
import { useProjectBrief } from "./useProjectBrief";

import type { AgentTask } from "@/agentDelegation/contracts";
import { mockAuth } from "@/test/setup/firebase-mocks";

const NOW = new Date("2026-10-05T12:00:00.000Z");
const originalAuthUser = mockAuth.currentUser;
const fetchSpy = vi.spyOn(globalThis, "fetch");

function task(
  overrides: Partial<AgentTask> & Pick<AgentTask, "id" | "status">,
): AgentTask {
  return {
    ownerId: "owner-1",
    projectId: "project-1",
    moveId: "move_tasked",
    moveText: "Write the pilot agreement",
    goalIds: ["goal_pilots"],
    repo: "buffalo/neighborhood-tool",
    note: null,
    requestedBy: "owner-2",
    connectionId: "conn_1",
    connectionOwnerId: "owner-1",
    runner: "cursor-cloud",
    externalId: null,
    externalUrl: null,
    artifactUrl: null,
    summary: null,
    reviewDraftId: null,
    revision: 2,
    createdAt: "2026-10-05T10:00:00.000Z",
    updatedAt: "2026-10-05T11:00:00.000Z",
    history: [],
    ...overrides,
  };
}

function brief(
  overrides: Partial<ProjectBriefView["model"]> = {},
): ProjectBriefView {
  return {
    text: "brief",
    context: {
      reference: { ownerId: "owner-1", projectId: "project-1" },
      title: "Neighborhood tool",
      access: "edit",
      ownerIds: ["owner-1", "owner-2"],
    },
    model: {
      ownerId: "owner-1",
      projectId: "project-1",
      revision: 4,
      ambition: "Every block club in Buffalo runs its meetings here.",
      goals: [
        {
          id: "goal_pilots",
          title: "Paying pilot organizations",
          unit: "orgs",
          current: 2,
          observedAt: "2026-10-01T15:00:00.000Z",
          observedBy: "owner",
          target: 5,
          targetDate: "2026-10-31",
        },
        {
          id: "goal_weekly",
          title: "Weekly active organizers",
          unit: "people",
          current: 30,
          observedAt: "2026-10-04T15:00:00.000Z",
          observedBy: "observation",
          target: 40,
          targetDate: null,
        },
      ],
      parts: [
        {
          id: "part_onboarding",
          name: "Onboarding",
          state: "In testing",
          progress: 70,
          gaps: ["No password reset yet"],
          goalIds: ["goal_pilots"],
        },
      ],
      moves: [
        {
          id: "move_tasked",
          text: "Write the pilot agreement",
          why: null,
          goalIds: ["goal_pilots"],
          proposedBy: "owner-2",
          proposedVia: null,
          status: "tasked",
          createdAt: "2026-10-02T12:00:00.000Z",
          closedAt: null,
        },
        {
          id: "move_weekly",
          text: "Send the weekly digest",
          why: "Organizers come back when they get a reminder.",
          goalIds: ["goal_weekly"],
          proposedBy: "owner-1",
          proposedVia: "claude-code",
          status: "open",
          createdAt: "2026-10-03T12:00:00.000Z",
          closedAt: null,
        },
        {
          id: "move_calls",
          text: "Call the two pilot organizations",
          why: "Both asked for a demo.",
          goalIds: ["goal_pilots"],
          proposedBy: "owner-1",
          proposedVia: null,
          status: "open",
          createdAt: "2026-10-04T12:00:00.000Z",
          closedAt: null,
        },
        {
          id: "move_done",
          text: "Ship the signup form",
          why: null,
          goalIds: ["goal_pilots"],
          proposedBy: "owner-1",
          proposedVia: null,
          status: "done",
          createdAt: "2026-09-20T12:00:00.000Z",
          closedAt: "2026-09-25T12:00:00.000Z",
        },
      ],
      updatedAt: "2026-10-04T15:00:00.000Z",
      updatedBy: "owner-1",
      ...overrides,
    },
    presence: {
      sessions: [
        {
          sessionId: "session_b",
          builderId: "owner-2",
          agent: "cursor",
          summary: "Adding password reset",
          paths: ["apps/web/src/auth"],
          partId: null,
          goalIds: [],
          startedAt: "2026-10-05T11:30:00.000Z",
          reportedAt: "2026-10-05T11:55:00.000Z",
        },
        {
          sessionId: "session_a",
          builderId: "owner-1",
          agent: "claude-code",
          summary: "Refactoring sign-in",
          paths: ["apps/web/src/auth/signin.ts"],
          partId: null,
          goalIds: [],
          startedAt: "2026-10-05T11:40:00.000Z",
          reportedAt: "2026-10-05T11:50:00.000Z",
        },
      ],
      overlaps: [
        { sessionIds: ["session_b", "session_a"], path: "apps/web/src/auth" },
      ],
    },
    tasks: [
      task({ id: "task_proposed", status: "proposed", revision: 1 }),
      task({
        id: "task_returned",
        status: "returned",
        moveText: "Draft the onboarding email",
        artifactUrl: "https://github.com/buffalo/neighborhood-tool/pull/12",
        revision: 3,
      }),
      task({
        id: "task_other",
        status: "accepted",
        moveText: "Fix the footer links",
        connectionOwnerId: "owner-2",
        updatedAt: "2026-10-04T11:00:00.000Z",
      }),
    ],
    names: { "owner-1": "Jordan", "owner-2": "Sam" },
  };
}

function json<T>(body: T, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface Call {
  readonly url: string;
  readonly method: string;
  readonly body: string;
}

function calls(): Call[] {
  return fetchSpy.mock.calls.map(([input, init]) => ({
    url: String(input),
    method: init?.method ?? "GET",
    body: String(init?.body ?? ""),
  }));
}

function posts(path: string) {
  return calls().filter((call) => call.method === "POST" && call.url === path);
}

function briefReads() {
  return calls().filter((call) =>
    call.url.startsWith("/api/project-model/brief"),
  );
}

/**
 * Routes each endpoint to a queue of responses; the last one repeats. This
 * stands in for the network so the view runs its real fetch code.
 */
function route(table: Record<string, Array<() => Response>>) {
  const used = new Map<string, number>();
  fetchSpy.mockImplementation(async (input, init) => {
    const url = String(input);
    const key = `${init?.method ?? "GET"} ${url.split("?")[0]}`;
    const queue = table[key];
    if (!queue || queue.length === 0) {
      return json({ error: `No route for ${key}` }, 500);
    }
    const index = used.get(key) ?? 0;
    used.set(key, index + 1);
    const next = queue[Math.min(index, queue.length - 1)];
    return next ? next() : json({ error: "No response" }, 500);
  });
}

function Harness({ viewerId = "owner-1" }: { viewerId?: string }) {
  const controller = useProjectBrief("project-1");
  return <ProjectGoals controller={controller} viewerId={viewerId} now={NOW} />;
}

describe("ProjectGoals", () => {
  beforeEach(() => {
    fetchSpy.mockReset();
    mockAuth.currentUser = { getIdToken: vi.fn(async () => "session-token") };
  });

  afterEach(() => {
    mockAuth.currentUser = originalAuthUser;
  });

  afterAll(() => {
    fetchSpy.mockRestore();
  });

  it("renders goals, parts, ranked moves, live agents and the viewer's waiting prompts", async () => {
    route({ "GET /api/project-model/brief": [() => json(brief())] });

    render(<Harness />);

    const pilots = await screen.findByRole("article", {
      name: "Paying pilot organizations",
    });
    expect(within(pilots).getByText("Goal 1 · 40% of target")).toBeVisible();
    expect(within(pilots).getByText("2")).toBeVisible();
    expect(within(pilots).getByText("→ 5 orgs by Oct 31")).toBeVisible();
    expect(
      within(pilots).getByText("as of Oct 1 · 26 days left"),
    ).toBeVisible();
    expect(
      within(pilots).getByRole("progressbar", { name: "Goal 1 progress" }),
    ).toHaveAttribute("value", "40");
    expect(screen.getByRole("button", { name: /Add a goal/u })).toBeVisible();
    expect(screen.getByText("Jordan, Sam")).toBeVisible();

    const parts = screen.getByRole("table");
    expect(within(parts).getByText("~70%")).toBeVisible();
    expect(within(parts).getByText("No password reset yet")).toBeVisible();
    expect(
      screen.getByText("A % only appears beside the gaps behind it"),
    ).toBeVisible();

    // Shared order: open moves ranked by goal distance first, tasked last, closed hidden.
    const items = screen
      .getAllByRole("listitem")
      .filter((item) => item.closest("ol"))
      .map((item) => item.querySelector("p")?.textContent);
    expect(items).toEqual([
      "Call the two pilot organizations",
      "Send the weekly digest",
      "Write the pilot agreement",
    ]);
    expect(screen.queryByText("Ship the signup form")).toBeNull();
    expect(
      screen.getByText("With Jordan’s agent · Waiting to start"),
    ).toBeVisible();

    const agents = screen.getByRole("region", { name: "Agents now" });
    const sessions = within(agents).getAllByRole("listitem");
    expect(sessions[0]).toHaveTextContent("Jordan · claude-code");
    expect(sessions[0]).toHaveTextContent("Refactoring sign-in");
    expect(sessions[0]).toHaveTextContent("10m ago");
    expect(within(agents).getByRole("alert")).toHaveTextContent(
      "Sam’s cursor and Jordan’s claude-code both touch apps/web/src/auth",
    );

    const waiting = screen.getByRole("region", { name: "Prompts waiting" });
    expect(
      within(waiting).getByRole("button", {
        name: "Start “Write the pilot agreement”",
      }),
    ).toBeVisible();
    expect(
      within(waiting).getByRole("button", {
        name: "Accept “Draft the onboarding email”",
      }),
    ).toBeVisible();
    expect(
      within(waiting).getByRole("link", { name: "View result" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/buffalo/neighborhood-tool/pull/12",
    );
    const history = screen.getByRole("region", { name: "Agent tasks" });
    expect(within(history).getByText("Fix the footer links")).toBeVisible();
  });

  it("renders nothing when the Project model is not enabled for the viewer", async () => {
    route({
      "GET /api/project-model/brief": [
        () =>
          json({ error: "Project model is not enabled for this account" }, 403),
      ],
    });

    const { container } = render(<Harness />);

    await waitFor(() => expect(briefReads()).toHaveLength(1));
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("shows loading, then the empty state for an owner with no goals", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchSpy.mockImplementation(async () => {
      await gate;
      return json(brief({ goals: [], parts: [], moves: [] }));
    });

    render(<Harness />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading goals…");

    release();
    expect(
      await screen.findByText("No goals yet — add 1 to 3 with a real number"),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Add a goal first. Every move names the goal it serves.",
      ),
    ).toBeVisible();
  });

  it("shows an error with a retry that reads the brief again", async () => {
    route({
      "GET /api/project-model/brief": [
        () => json({ error: "Unable to complete this operation." }, 503),
        () => json(brief()),
      ],
    });
    const user = userEvent.setup();

    render(<Harness />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to complete this operation.",
    );
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("article", {
        name: "Paying pilot organizations",
      }),
    ).toBeVisible();
  });

  it("records a goal's number at the current revision and reloads", async () => {
    route({
      "GET /api/project-model/brief": [() => json(brief())],
      "POST /api/project-model": [() => json({ model: brief().model })],
    });
    const user = userEvent.setup();

    render(<Harness />);
    await user.click(
      await screen.findByRole("button", {
        name: "Update number for Paying pilot organizations",
      }),
    );
    const input = screen.getByLabelText("Current orgs");
    await user.clear(input);
    await user.type(input, "3");
    await user.click(screen.getByRole("button", { name: "Save number" }));

    await waitFor(() => expect(posts("/api/project-model")).toHaveLength(1));
    expect(JSON.parse(posts("/api/project-model")[0]?.body ?? "")).toEqual({
      project: { ownerId: "owner-1", projectId: "project-1" },
      expectedRevision: 4,
      changes: [{ kind: "observeGoal", goalId: "goal_pilots", value: 3 }],
    });
    await waitFor(() => expect(briefReads()).toHaveLength(2));
    expect(screen.queryByRole("button", { name: "Save number" })).toBeNull();
  });

  it("requires a gap behind a partial %, then shows the server's rule message", async () => {
    route({
      "GET /api/project-model/brief": [() => json(brief())],
      "POST /api/project-model": [
        () =>
          json({ error: 'Part "Payments" names unknown goal goal_gone' }, 400),
      ],
    });
    const user = userEvent.setup();

    render(<Harness />);
    await user.click(await screen.findByRole("button", { name: "Add a part" }));
    await user.type(screen.getByLabelText("Part"), "Payments");
    await user.type(screen.getByLabelText("Progress %"), "40");
    await user.click(screen.getByRole("button", { name: "Add part" }));

    const partForm = screen.getByRole("form", { name: "Add a part" });
    expect(within(partForm).getByRole("alert")).toHaveTextContent(
      "Name at least one gap behind a % below 100.",
    );
    expect(posts("/api/project-model")).toHaveLength(0);

    await user.type(screen.getByLabelText("Gaps, one per line"), "No refunds");
    await user.click(screen.getByRole("button", { name: "Add part" }));

    await waitFor(() =>
      expect(within(partForm).getByRole("alert")).toHaveTextContent(
        'Part "Payments" names unknown goal goal_gone',
      ),
    );
    const body = JSON.parse(posts("/api/project-model")[0]?.body ?? "");
    expect(body.changes[0]).toMatchObject({
      kind: "setPart",
      part: {
        name: "Payments",
        progress: 40,
        gaps: ["No refunds"],
        goalIds: [],
      },
    });
  });

  it("reloads and explains when another edit landed first (409)", async () => {
    route({
      "GET /api/project-model/brief": [
        () => json(brief()),
        () => json(brief({ revision: 5 })),
      ],
      "POST /api/project-model": [
        () =>
          json(
            { error: "This Project model changed. Reload before editing." },
            409,
          ),
      ],
    });
    const user = userEvent.setup();

    render(<Harness />);
    await user.click(
      await screen.findByRole("button", { name: "Propose a move" }),
    );
    await user.type(
      screen.getByLabelText("Move"),
      "Ask the library for a room",
    );
    await user.click(screen.getByRole("button", { name: "Propose move" }));

    const moveForm = screen.getByRole("form", { name: "Propose a next move" });
    expect(await within(moveForm).findByRole("alert")).toHaveTextContent(
      "Someone else changed this Project while you were editing.",
    );
    expect(briefReads()).toHaveLength(2);
    const body = JSON.parse(posts("/api/project-model")[0]?.body ?? "");
    expect(body.expectedRevision).toBe(4);
    expect(body.changes[0]).toMatchObject({
      kind: "proposeMove",
      move: { text: "Ask the library for a room", goalIds: ["goal_pilots"] },
    });
  });

  it("hands an open move to one of the Project's agent connections", async () => {
    route({
      "GET /api/project-model/brief": [() => json(brief())],
      "GET /api/agent-connections/project": [
        () =>
          json({
            connections: [
              {
                id: "conn_sam",
                builderId: "owner-2",
                runner: "claude-routine",
                label: "Sam's routine",
                repos: ["buffalo/neighborhood-tool", "buffalo/site"],
                createdAt: "2026-09-01T00:00:00.000Z",
              },
            ],
          }),
      ],
      "POST /api/agent-tasks": [
        () =>
          json({
            task: task({
              id: "task_new",
              status: "proposed",
              moveId: "move_calls",
              moveText: "Call the two pilot organizations",
              connectionOwnerId: "owner-2",
              requestedBy: "owner-1",
              connectionId: "conn_sam",
              runner: "claude-routine",
              revision: 1,
            }),
          }),
      ],
    });
    const user = userEvent.setup();

    render(<Harness />);
    const handOffs = await screen.findAllByRole("button", {
      name: "Hand to an agent",
    });
    await user.click(handOffs[0] ?? document.body);
    const picker = await screen.findByRole("group", {
      name: "Hand “Call the two pilot organizations” to an agent",
    });
    await user.click(
      await within(picker).findByRole("radio", { name: /Sam's routine/u }),
    );
    await user.click(
      within(picker).getByRole("radio", { name: "buffalo/site" }),
    );
    await user.type(
      within(picker).getByLabelText("Note for the agent (optional)"),
      "Use the demo script",
    );
    await user.click(
      within(picker).getByRole("button", { name: "Send to agent" }),
    );

    await waitFor(() => expect(posts("/api/agent-tasks")).toHaveLength(1));
    expect(JSON.parse(posts("/api/agent-tasks")[0]?.body ?? "")).toEqual({
      project: { ownerId: "owner-1", projectId: "project-1" },
      moveId: "move_calls",
      connectionOwnerId: "owner-2",
      connectionId: "conn_sam",
      repo: "buffalo/site",
      note: "Use the demo script",
    });
    await waitFor(() =>
      expect(screen.queryByRole("group", { name: /to an agent/u })).toBeNull(),
    );
    expect(briefReads()).toHaveLength(2);
  });

  it("starts a prompt waiting on the viewer at the task's revision", async () => {
    route({
      "GET /api/project-model/brief": [() => json(brief())],
      "POST /api/agent-tasks/decide": [
        () =>
          json({
            task: task({ id: "task_proposed", status: "started", revision: 2 }),
          }),
      ],
    });
    const user = userEvent.setup();

    render(<Harness />);
    await user.click(
      await screen.findByRole("button", {
        name: "Start “Write the pilot agreement”",
      }),
    );

    await waitFor(() =>
      expect(posts("/api/agent-tasks/decide")).toHaveLength(1),
    );
    expect(JSON.parse(posts("/api/agent-tasks/decide")[0]?.body ?? "")).toEqual(
      {
        project: { ownerId: "owner-1", projectId: "project-1" },
        taskId: "task_proposed",
        expectedRevision: 1,
        decision: "start",
      },
    );
    await waitFor(() => expect(briefReads()).toHaveLength(2));
  });

  it("gives a collaborator read access without owner controls", async () => {
    const view = brief();
    route({
      "GET /api/project-model/brief": [
        () => json({ ...view, context: { ...view.context, access: "read" } }),
      ],
    });

    render(<Harness viewerId="collaborator-1" />);

    expect(
      await screen.findByRole("article", {
        name: "Paying pilot organizations",
      }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /Add a goal/u })).toBeNull();
    expect(screen.queryByRole("button", { name: /Update number/u })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add a part" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Propose a move" }),
    ).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: "Prompts waiting" })).getByText(
        "Nothing is waiting on your agents.",
      ),
    ).toBeVisible();
  });
});

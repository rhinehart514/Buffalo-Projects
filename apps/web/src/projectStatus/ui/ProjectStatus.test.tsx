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

import { ProjectStatus, ProjectStatusView } from "./ProjectStatus";
import { cardLines, ProjectStatusCard } from "./TeamStatus";

import type { ProjectStatus as ProjectStatusData } from "@/projectStatus/contracts";
import { mockAuth } from "@/test/setup/firebase-mocks";

const NOW = new Date("2026-10-19T16:00:00.000Z");
const originalAuthUser = mockAuth.currentUser;
const fetchSpy = vi.spyOn(globalThis, "fetch");

function status(overrides: Partial<ProjectStatusData> = {}): ProjectStatusData {
  return {
    project: {
      id: "bp",
      ownerId: "jacob",
      title: "Buffalo Projects",
      href: "/app/bp",
    },
    viewer: { builderId: "jacob", role: "owner", canEditModel: true },
    modelEnabled: true,
    modelRevision: 4,
    shipped: [
      {
        kind: "entry",
        id: "e1",
        title: "Launched sign-up",
        builderId: "marshall",
        at: "2026-10-18T16:00:00.000Z",
      },
    ],
    inProgress: [
      {
        kind: "move",
        moveId: "m-plain",
        text: "Email the 14",
        assigneeId: "noah",
        tasked: false,
        agent: null,
      },
    ],
    blocked: [
      {
        moveId: "m-block",
        text: "Ship payments",
        blockedOn: "Stripe review",
        assigneeId: null,
      },
    ],
    waitingOn: [
      {
        kind: "move",
        moveId: "m-wait",
        text: "Approve the budget",
        waitingOn: { kind: "member", builderId: "jacob" },
        reason: null,
        assigneeId: null,
      },
    ],
    members: [
      {
        builderId: "jacob",
        name: "Jacob",
        role: "owner",
        profileHref: "/b/jacob",
        lastActivity: null,
      },
      {
        builderId: "marshall",
        name: "Marshall",
        role: "co_owner",
        profileHref: "/b/marshall",
        lastActivity: {
          kind: "entry",
          label: "Logged “Launched sign-up”",
          at: "2026-10-18T16:00:00.000Z",
        },
      },
      {
        builderId: "noah",
        name: "Noah",
        role: "collaborator",
        profileHref: null,
        lastActivity: null,
      },
    ],
    needsViewer: 1,
    assignedToViewer: 0,
    lastActivityAt: "2026-10-18T16:00:00.000Z",
    generatedAt: NOW.toISOString(),
    ...overrides,
  };
}

beforeEach(() => {
  fetchSpy.mockReset();
  mockAuth.currentUser = { getIdToken: vi.fn(async () => "session-token") };
});
afterEach(() => {
  mockAuth.currentUser = originalAuthUser;
});
afterAll(() => fetchSpy.mockRestore());

describe("ProjectStatusView", () => {
  it("shows each bucket, who it waits on, and links only public profiles", () => {
    render(
      <ProjectStatusView
        status={status()}
        onChanged={vi.fn(async () => {})}
        now={NOW}
      />,
    );
    expect(screen.getByText("Approve the budget")).toBeVisible();
    expect(screen.getByText("Waiting on You")).toBeVisible();
    expect(screen.getByText("Blocked: Stripe review")).toBeVisible();
    expect(screen.getByText("Noah has it")).toBeVisible();
    expect(screen.getAllByText("Launched sign-up").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Marshall" })).toHaveAttribute(
      "href",
      "/b/marshall",
    );
    expect(screen.queryByRole("link", { name: "Noah" })).toBeNull();
    const people = screen
      .getByRole("heading", { name: "People" })
      .closest("section");
    expect(people && within(people).getByText("Noah")).toBeVisible();
  });

  it("marks a move blocked through the Project model route at the current revision", async () => {
    const onChanged = vi.fn(async () => {});
    fetchSpy.mockResolvedValue(
      Response.json({
        model: {
          ownerId: "jacob",
          projectId: "bp",
          revision: 5,
          ambition: null,
          goals: [],
          parts: [],
          moves: [],
          updatedAt: null,
          updatedBy: null,
        },
      }),
    );
    const user = userEvent.setup();
    render(
      <ProjectStatusView status={status()} onChanged={onChanged} now={NOW} />,
    );
    const item = screen.getByText("Email the 14").closest("li");
    if (!item) {
      throw new Error("missing move");
    }
    await user.click(
      within(item).getByRole("button", { name: "Mark blocked" }),
    );
    await user.type(within(item).getByLabelText("Blocked on"), "Need the list");
    await user.selectOptions(within(item).getByLabelText("Waiting on"), [
      "member:marshall",
    ]);
    await user.click(within(item).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    const [path, init] = fetchSpy.mock.calls[0] ?? [];
    expect(path).toBe("/api/project-model");
    expect(JSON.parse(String(init?.body))).toEqual({
      project: { ownerId: "jacob", projectId: "bp" },
      expectedRevision: 4,
      changes: [
        {
          kind: "setMoveBlocked",
          moveId: "m-plain",
          blockedOn: "Need the list",
          waitingOn: { builderId: "marshall" },
        },
      ],
    });
  });

  it("gives a collaborator actions only on moves assigned to them", () => {
    render(
      <ProjectStatusView
        status={status({
          viewer: {
            builderId: "noah",
            role: "collaborator",
            canEditModel: false,
          },
        })}
        onChanged={vi.fn(async () => {})}
        now={NOW}
      />,
    );
    expect(screen.queryByLabelText("Who has this move")).toBeNull();
    const mine = screen.getByText("Email the 14").closest("li");
    const theirs = screen.getByText("Ship payments").closest("li");
    expect(
      mine && within(mine).getByRole("button", { name: "Mark blocked" }),
    ).toBeTruthy();
    expect(
      theirs && within(theirs).queryByRole("button", { name: /blocked/u }),
    ).toBeNull();
  });

  it("explains the missing model parts when Goals is off", () => {
    render(
      <ProjectStatusView
        status={status({
          modelEnabled: false,
          modelRevision: null,
          viewer: { builderId: "jacob", role: "owner", canEditModel: false },
          inProgress: [],
          blocked: [],
          waitingOn: [],
          needsViewer: 0,
        })}
        onChanged={vi.fn(async () => {})}
        now={NOW}
      />,
    );
    expect(
      screen.getByText(
        "Next moves and agent work show here once Goals is on for your account.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Mark blocked" })).toBeNull();
  });
});

describe("ProjectStatus loader", () => {
  it("reads status for the Project with the session token", async () => {
    fetchSpy.mockResolvedValue(Response.json({ status: status() }));
    render(<ProjectStatus projectId="bp" />);
    expect(await screen.findByText("Approve the budget")).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/projects/bp/status",
      expect.objectContaining({
        headers: { Authorization: "Bearer session-token" },
      }),
    );
  });

  it("says so when the viewer is not on the Project", async () => {
    fetchSpy.mockResolvedValue(
      Response.json({ error: "Project not found" }, { status: 404 }),
    );
    render(<ProjectStatus projectId="bp" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "not available to you",
    );
  });
});

describe("team cards", () => {
  it("leads with what waits on the viewer", () => {
    expect(cardLines(status()).map((line) => line.text)).toEqual([
      "Approve the budget",
      "Ship payments",
      "Email the 14",
    ]);
    render(<ProjectStatusCard status={status()} now={NOW} />);
    expect(screen.getByText("1 waiting on you")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Buffalo Projects" }),
    ).toHaveAttribute("href", "/app/bp");
  });
});

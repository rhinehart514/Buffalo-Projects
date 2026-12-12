import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NOW, project, projectPage } from "./fixtures";

import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

const actions = vi.hoisted(() => ({
  repositoryCandidates: vi.fn(),
  unlinkSource: vi.fn(),
  relinkSource: vi.fn(),
  projectShareLink: vi.fn(),
  setProjectShareLink: vi.fn(),
  readYourProjects: vi.fn(),
  attachToProject: vi.fn(),
  companyFacts: vi.fn(),
  changeCompanyFact: vi.fn(),
  projectPeople: vi.fn(),
  joinState: vi.fn(),
  answerJoinAsk: vi.fn(),
  askToJoinByLink: vi.fn(),
  renameProject: vi.fn(),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- server actions call Firestore and Firebase Auth, which jsdom cannot reach
vi.mock("../ownerActions", () => actions);
const client = vi.hoisted(() => ({
  ownerToken: vi.fn(async () => "token"),
  publishLines: vi.fn(async () => undefined),
  deleteProjectLater: vi.fn(),
}));
// oxlint-disable-next-line anti-slop/no-module-mocking -- the client calls send an ID token to live routes; the test records them instead
vi.mock("../ownerClient", () => client);
const said = vi.hoisted(() => ({ say: vi.fn() }));
// oxlint-disable-next-line anti-slop/no-module-mocking -- toasts render through sonner outside this tree; the test reads what was said and calls its Undo
vi.mock("@/components/patterns/Say/say", () => ({
  ...said,
  UNDO_FOR_MS: 20_000,
}));

const { ProjectView } = await import("../ProjectView");
const { ProjectRoom } = await import("@/profile/projects/ProjectRoom");

const reload = vi.fn(async () => undefined);

function frame(node: React.ReactNode, router = recordingRouter()) {
  return render(
    <NextRouterFrame pathname="/b/ada" router={router}>
      {node}
    </NextRouterFrame>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  actions.repositoryCandidates.mockResolvedValue({ ok: true, value: [] });
});

describe("ProjectView", () => {
  it("shows a visitor only published lines, each with its source and when it was checked", () => {
    frame(
      <ProjectView
        project={projectPage(false).project}
        link={"a".repeat(32)}
      />,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "TruckMap" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Released v1.2.0" })).toBeVisible();
    expect(screen.queryByText("Fix the menu sync")).toBeNull();
    expect(
      screen.getAllByText(/ada\/truckmap · .* · checked 3 hours ago/u).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("switch")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Delete|Unlink|Copy/u }),
    ).toBeNull();
    // Nobody's name or page: the owner here is Ada Okafor at /b/ada.
    expect(screen.queryByText(/Ada Okafor/u)).toBeNull();
    expect(document.querySelector('a[href^="/b/"]')).toBeNull();
  });
});

const nothing = { ok: false, error: "not in this test" };

/** Opens the room and waits for the canvas's read of the project to land. */
async function room(router = recordingRouter()) {
  render(
    <NextRouterFrame pathname="/b/ada/truckmap" router={router}>
      <ProjectRoom page={projectPage(true)} owner={{ reload }} />
    </NextRouterFrame>,
  );
  await screen.findByRole("button", { name: "Unlink ada/truckmap" });
}

describe("ProjectRoom", () => {
  beforeEach(() => {
    actions.readYourProjects.mockResolvedValue({
      ok: true,
      value: {
        handle: "ada",
        name: "Ada Okafor",
        projects: [
          {
            project: project("truckmap", "TruckMap", "public"),
            people: [{ uid: "ada", name: "Ada Okafor", photo: null }],
            agents: [],
            since: null,
          },
        ],
      },
    });
    actions.repositoryCandidates.mockResolvedValue({ ok: true, value: [] });
    actions.projectShareLink.mockResolvedValue({
      ok: true,
      value: { link: null },
    });
    for (const read of [
      actions.companyFacts,
      actions.projectPeople,
      actions.joinState,
    ]) {
      read.mockResolvedValue(nothing);
    }
  });

  it("offers a link, never Public or a badge, and takes it back", async () => {
    const user = userEvent.setup();
    actions.setProjectShareLink
      .mockResolvedValueOnce({ ok: true, value: { link: "a".repeat(32) } })
      .mockResolvedValueOnce({ ok: true, value: { link: null } });
    await room();
    expect(
      screen.queryByRole("switch", { name: "Show TruckMap to everyone" }),
    ).toBeNull();
    expect(screen.queryByText(/badge\.svg/u)).toBeNull();
    await user.click(
      await screen.findByRole("button", { name: "Make and copy a link" }),
    );
    expect(actions.setProjectShareLink).toHaveBeenCalledWith(
      "token",
      "truckmap",
      true,
    );
    expect(
      await screen.findByText(new RegExp(`/s/${"a".repeat(32)}$`, "u")),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Turn off" }));
    expect(actions.setProjectShareLink).toHaveBeenLastCalledWith(
      "token",
      "truckmap",
      false,
    );
    expect(
      await screen.findByRole("button", { name: "Make and copy a link" }),
    ).toBeVisible();
  });

  it("gives the owner a show or hide on every line, unlink and delete", async () => {
    const user = userEvent.setup();
    await room();
    const hidden = screen.getByRole("switch", {
      name: "Show “Fix the menu sync” to people you share it with",
    });
    expect(hidden).not.toBeChecked();
    await user.click(hidden);
    expect(client.publishLines).toHaveBeenCalledWith("truckmap", ["e2"], true);
    expect(hidden).toBeChecked();
    expect(
      await screen.findByRole("button", { name: "Unlink ada/truckmap" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Delete this project" }),
    ).toBeVisible();
  });

  it("renames the project where its name is, and Escape leaves it", async () => {
    const user = userEvent.setup();
    actions.renameProject.mockResolvedValue({
      ok: true,
      value: { name: "TruckMap for food trucks" },
    });
    await room();
    await user.click(screen.getByRole("button", { name: "TruckMap. Rename" }));
    await user.keyboard("{Escape}");
    expect(actions.renameProject).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "TruckMap. Rename" }));
    const field = screen.getByRole("textbox", { name: "Project name" });
    await user.clear(field);
    await user.type(field, "TruckMap for food trucks{Enter}");
    expect(actions.renameProject).toHaveBeenCalledWith(
      "token",
      "truckmap",
      "TruckMap for food trucks",
    );
    expect(
      await screen.findByRole("button", {
        name: "TruckMap for food trucks. Rename",
      }),
    ).toBeVisible();
  });

  it("unlinks a source with an Undo that puts it back", async () => {
    const user = userEvent.setup();
    const unlinked = {
      kind: "repo",
      ref: "https://github.com/ada/truckmap",
      label: "ada/truckmap",
      countsPublicly: true,
    };
    actions.unlinkSource.mockResolvedValueOnce({ ok: true, value: unlinked });
    actions.relinkSource.mockResolvedValueOnce({ ok: true, value: true });
    await room();
    await user.click(
      await screen.findByRole("button", { name: "Unlink ada/truckmap" }),
    );
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    said.say.mock.calls.at(-1)?.[0].undo();
    await waitFor(() =>
      expect(actions.relinkSource).toHaveBeenCalledWith(
        "token",
        "truckmap",
        unlinked,
      ),
    );
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
  });

  it("deletes the project and returns to your projects", async () => {
    const user = userEvent.setup();
    const router = recordingRouter();
    client.deleteProjectLater.mockReturnValueOnce({
      undo: vi.fn(),
      done: Promise.resolve("deleted"),
    });
    await room(router);
    await user.click(
      screen.getByRole("button", { name: "Delete this project" }),
    );
    expect(client.deleteProjectLater).toHaveBeenCalledWith("truckmap");
    expect(router.visits).toEqual(["/projects"]);
  });
});

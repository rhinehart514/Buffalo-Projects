import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NOW, project, projectPage } from "./fixtures";

import type { User } from "firebase/auth";

import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

const actions = vi.hoisted(() => ({
  repositoryCandidates: vi.fn(),
  unlinkSource: vi.fn(),
  relinkSource: vi.fn(),
  setProjectShareLink: vi.fn(),
  readYourProjects: vi.fn(),
  attachToProject: vi.fn(),
  companyFacts: vi.fn(),
  changeCompanyFact: vi.fn(),
  fundingOpenTo: vi.fn(),
  projectPeople: vi.fn(),
  joinState: vi.fn(),
  answerJoinAsk: vi.fn(),
  askToJoinByLink: vi.fn(),
  renameProject: vi.fn(),
  setProjectWords: vi.fn(),
  readWhatItShows: vi.fn(),
  takeOffProject: vi.fn(),
  readYourSharing: vi.fn(),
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
const { sharedProject } = await import("../sharedProject");
const { forgetOwnerReads } = await import("@/stores/ownerReads");
const { useAuthStore } = await import("@/stores/authStore");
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

  it("drops a description that only repeats the name, and says what Stage rests on instead of a zero", () => {
    const shared = projectPage(false).project;
    frame(
      <ProjectView
        project={{
          ...shared,
          description: "TruckMap.",
          sources: [],
          lastSourcedAt: null,
          lines: [],
        }}
        link={"a".repeat(32)}
      />,
    );
    expect(screen.getAllByText("TruckMap")).toHaveLength(1);
    expect(
      screen.getByText(/An idea, not yet checked against a source\./u),
    ).toBeVisible();
    expect(screen.queryByText("Last change")).toBeNull();
    expect(screen.queryByText("0")).toBeNull();
  });
});

it("says a shared project's source isn't confirmed instead of calling it an unchecked idea", () => {
  frame(
    <ProjectView
      project={{
        ...projectPage(false).project,
        stage: "idea",
        sources: [],
        lastSourcedAt: null,
        lines: [],
        unconfirmed: true,
      }}
      link={"a".repeat(32)}
    />,
  );
  expect(screen.getByText("Not confirmed yet")).toBeVisible();
  expect(screen.getByText(/hasn’t confirmed that its source/u)).toBeVisible();
  expect(screen.queryByText(/An idea/u)).toBeNull();
  expect(screen.queryByText("Idea")).toBeNull();
});

const shows = (description = "TruckMap, from its README") => ({
  ...sharedProject(projectPage(false)),
  description,
});

const nothing = { ok: false, error: "not in this test" };

/** Opens the room and waits for the canvas's read of the project to land. */
/** The room, with its settings sheet open unless `settings` is false. */
async function room(
  router = recordingRouter(),
  settings = true,
  page = projectPage(true),
) {
  render(
    <NextRouterFrame pathname="/b/ada/truckmap" router={router}>
      <ProjectRoom page={page} owner={{ reload }} />
    </NextRouterFrame>,
  );
  if (!settings) {
    return;
  }
  await userEvent.click(
    await screen.findByRole("button", { name: "Project settings" }),
  );
  await screen.findByRole("button", { name: "Unlink ada/truckmap" });
}

describe("ProjectRoom", () => {
  beforeEach(() => {
    // The room reads its row from the cache the signed-in pages share.
    forgetOwnerReads();
    useAuthStore.setState({ user: { uid: "ada" } as User, initialized: true });
    actions.readYourProjects.mockResolvedValue({
      ok: true,
      value: {
        handle: "ada",
        name: "Ada Okafor",
        projects: [
          {
            project: project("truckmap", "TruckMap", "public"),
            role: "owner",
            canDelete: true,
            ownerName: null,
            team: null,
            people: [{ uid: "ada", name: "Ada Okafor", photo: null }],
            agents: [],
            since: null,
          },
        ],
      },
    });
    actions.repositoryCandidates.mockResolvedValue({ ok: true, value: [] });
    actions.readYourSharing.mockResolvedValue({
      ok: true,
      value: [
        {
          projectId: "truckmap",
          name: "TruckMap",
          link: null,
          asks: [],
          notes: [],
        },
      ],
    });
    actions.readWhatItShows.mockResolvedValue({
      ok: true,
      value: shows(),
    });
    for (const read of [
      actions.companyFacts,
      actions.fundingOpenTo,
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
    // Turning off can't be taken back (the address dies), so it asks twice.
    await user.click(screen.getByRole("button", { name: "Turn off" }));
    await user.click(screen.getByRole("button", { name: "Turn off link" }));
    expect(actions.setProjectShareLink).toHaveBeenLastCalledWith(
      "token",
      "truckmap",
      false,
    );
    expect(
      await screen.findByRole("button", { name: "Make and copy a link" }),
    ).toBeVisible();
  });

  it("says who can see it by the name, and answers a request from Share", async () => {
    const user = userEvent.setup();
    actions.readYourSharing.mockResolvedValue({
      ok: true,
      value: [
        {
          projectId: "truckmap",
          name: "TruckMap",
          link: "a".repeat(32),
          asks: [
            {
              uid: "dev",
              name: "Dev Builder",
              photo: null,
              askedAt: new Date(NOW).toISOString(),
            },
          ],
          notes: [],
        },
      ],
    });
    actions.answerJoinAsk.mockResolvedValue({ ok: true, value: "joined" });
    await room(recordingRouter(), false);
    expect(
      await screen.findByRole("button", {
        name: "Sharing: Link on, 1 asking to join",
      }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Share" }));
    expect(
      await screen.findByText(
        /Never your name, email, company facts or funding/u,
      ),
    ).toBeVisible();
    expect(screen.getByText("Dev Builder asked to join")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(actions.answerJoinAsk).toHaveBeenCalledWith(
      "token",
      "truckmap",
      "dev",
      true,
    );
    expect(
      await screen.findByRole("button", {
        name: "Sharing: Link on, anyone with it can read",
      }),
    ).toBeVisible();
  });

  it("turning the link off says a waiting request is still waiting, with Decline", async () => {
    const user = userEvent.setup();
    actions.readYourSharing.mockResolvedValue({
      ok: true,
      value: [
        {
          projectId: "truckmap",
          name: "TruckMap",
          link: "a".repeat(32),
          asks: [
            {
              uid: "dev",
              name: "Dev Builder",
              photo: null,
              askedAt: new Date(NOW).toISOString(),
            },
          ],
          notes: [],
        },
      ],
    });
    actions.setProjectShareLink.mockResolvedValue({
      ok: true,
      value: { link: null },
    });
    actions.answerJoinAsk.mockResolvedValue({ ok: true, value: "declined" });
    await room(recordingRouter(), false);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(await screen.findByRole("button", { name: "Turn off" }));
    await user.click(screen.getByRole("button", { name: "Turn off link" }));
    await waitFor(() =>
      expect(said.say).toHaveBeenCalledWith(
        expect.objectContaining({
          text: "Link off. Dev Builder’s request to join is still waiting.",
        }),
      ),
    );
    said.say.mock.calls.at(-1)?.[0].action.onClick();
    await waitFor(() =>
      expect(actions.answerJoinAsk).toHaveBeenCalledWith(
        "token",
        "truckmap",
        "dev",
        false,
      ),
    );
  });

  it("gives the owner a show or hide on every line, unlink and delete", async () => {
    const user = userEvent.setup();
    await room(recordingRouter(), false);
    await user.click(await screen.findByRole("button", { name: /^All \d/u }));
    const hidden = screen.getByRole("switch", {
      name: "Show “Fix the menu sync” to people you share it with",
    });
    expect(hidden).not.toBeChecked();
    await user.click(hidden);
    expect(client.publishLines).toHaveBeenCalledWith("truckmap", ["e2"], true);
    expect(hidden).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Project settings" }));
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
      "TruckMap",
    );
    expect(
      await screen.findByRole("button", {
        name: "TruckMap for food trucks. Rename",
      }),
    ).toBeVisible();
  });

  it("keeps a typed name when someone else renamed it meanwhile, and saves it only if asked", async () => {
    const user = userEvent.setup();
    actions.renameProject
      .mockResolvedValueOnce({
        ok: false,
        error: "The project changed; read it again",
        conflict: { now: "Truck Finder" },
      })
      .mockResolvedValueOnce({ ok: true, value: { name: "Food trucks" } });
    await room();
    await user.click(screen.getByRole("button", { name: "TruckMap. Rename" }));
    const field = screen.getByRole("textbox", { name: "Project name" });
    await user.clear(field);
    await user.type(field, "Food trucks{Enter}");
    expect(await screen.findByText(/changed to “Truck Finder”/u)).toBeVisible();
    expect(field).toHaveValue("Food trucks");
    await user.click(screen.getByRole("button", { name: "Use mine" }));
    expect(actions.renameProject).toHaveBeenLastCalledWith(
      "token",
      "truckmap",
      "Food trucks",
      "Truck Finder",
    );
    expect(
      await screen.findByRole("button", { name: "Food trucks. Rename" }),
    ).toBeVisible();
  });

  it("shows the owner what the link shows before making it, words and all, and takes the words off", async () => {
    const user = userEvent.setup();
    const secret = "Selling hot sauce so I can quit my job at the plant";
    let arrives: () => void = () => undefined;
    actions.readWhatItShows.mockReturnValueOnce(
      new Promise((resolve) => {
        arrives = () => resolve({ ok: true, value: shows(secret) });
      }),
    );
    await room(recordingRouter(), false);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    const make = await screen.findByRole("button", {
      name: "Make and copy a link",
    });
    // Not before they've been shown what it shows.
    expect(make).toBeDisabled();
    arrives();
    const seen = within(
      await screen.findByRole("region", { name: "What the link shows" }),
    );
    expect(await seen.findByText(secret)).toBeVisible();
    expect(seen.getByText("Released v1.2.0")).toBeVisible();
    expect(seen.queryByText("Fix the menu sync")).toBeNull();
    expect(make).toBeEnabled();

    actions.setProjectWords.mockResolvedValue({
      ok: true,
      value: { words: "" },
    });
    actions.readWhatItShows.mockResolvedValue({ ok: true, value: shows("") });
    await user.click(seen.getByRole("button", { name: "Remove description" }));
    expect(actions.setProjectWords).toHaveBeenCalledWith(
      "token",
      "truckmap",
      "",
      secret,
    );
    await waitFor(() => expect(seen.queryByText(secret)).toBeNull());
    expect(
      seen.getByRole("button", { name: "Add a description" }),
    ).toBeVisible();
  });

  it("shows the owner every address the link opens", async () => {
    const user = userEvent.setup();
    const value = shows();
    actions.readWhatItShows.mockResolvedValue({
      ok: true,
      value: {
        ...value,
        lines: value.lines.map((line) => ({
          ...line,
          source: null,
          url: "https://docs.example/private-plan?key=1",
        })),
      },
    });
    await room(recordingRouter(), false);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    expect(
      await screen.findByRole("link", {
        name: "Opens docs.example/private-plan?key=1",
      }),
    ).toHaveAttribute("href", "https://docs.example/private-plan?key=1");
    // No fact is a link on the page, so its address isn't sent to it.
    expect(value.facts.every((fact) => fact.url === null)).toBe(true);
  });

  it("keeps typed words when what the link shows can't be read again after a clash", async () => {
    const user = userEvent.setup();
    await room(recordingRouter(), false);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(
      await screen.findByRole("button", { name: "Edit description" }),
    );
    const field = screen.getByRole("textbox", { name: "Description" });
    await user.clear(field);
    await user.type(field, "Where the trucks are");
    actions.setProjectWords.mockResolvedValueOnce({
      ok: false,
      error: "The project changed; read it again",
      conflict: { now: "Every truck in town" },
    });
    actions.readWhatItShows.mockRejectedValueOnce(new Error("offline"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(/Couldn’t read what the link shows/u),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue(
      "Where the trucks are",
    );
    // What is on screen may be old, so no link is made from it.
    expect(
      screen.getByRole("button", { name: "Make and copy a link" }),
    ).toBeDisabled();
  });

  it("keeps typed words when the description changed meanwhile", async () => {
    const user = userEvent.setup();
    await room(recordingRouter(), false);
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(
      await screen.findByRole("button", { name: "Edit description" }),
    );
    const field = screen.getByRole("textbox", { name: "Description" });
    await user.clear(field);
    await user.type(field, "Where the trucks are");
    actions.setProjectWords.mockResolvedValueOnce({
      ok: false,
      error: "The project changed; read it again",
      conflict: { now: "Every truck in town" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(/changed to “Every truck in town”/u),
    ).toBeVisible();
    expect(field).toHaveValue("Where the trucks are");
  });

  it("gives whoever started it Remove, and hides delete from anyone else, who can leave", async () => {
    const user = userEvent.setup();
    const people = (starter: "ada" | "ben") => ({
      ok: true,
      value: {
        asks: [],
        people: [
          {
            uid: "ada",
            name: "Ada",
            photo: null,
            you: true,
            role: "owner",
            starter: starter === "ada",
          },
          {
            uid: "ben",
            name: "Ben",
            photo: null,
            you: false,
            role: "contributor",
            starter: starter === "ben",
          },
        ],
      },
    });
    actions.projectPeople.mockResolvedValue(people("ada"));
    actions.takeOffProject.mockResolvedValue({
      ok: true,
      value: { linkOn: true },
    });
    await room();
    // Someone a team put on it is listed too, by what they can do.
    expect(await screen.findByText("Helps on it")).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Remove" }));
    await user.click(screen.getByRole("button", { name: "Remove Ben" }));
    expect(actions.takeOffProject).toHaveBeenCalledWith(
      "token",
      "truckmap",
      "ben",
    );
    await waitFor(() => expect(screen.queryByText("Ben")).toBeNull());
  });

  it("someone who joined can leave, but isn't offered delete or remove", async () => {
    const user = userEvent.setup();
    const router = recordingRouter();
    actions.projectPeople.mockResolvedValue({
      ok: true,
      value: {
        asks: [],
        people: [
          {
            uid: "ben",
            name: "Ben",
            photo: null,
            you: false,
            role: "owner",
            starter: true,
          },
          {
            uid: "ada",
            name: "Ada",
            photo: null,
            you: true,
            role: "owner",
            starter: false,
          },
        ],
      },
    });
    actions.takeOffProject.mockResolvedValue({
      ok: true,
      value: { linkOn: false },
    });
    await room(router, true, { ...projectPage(true), canDelete: false });
    await user.click(await screen.findByRole("button", { name: "Leave" }));
    expect(
      screen.queryByRole("button", { name: "Delete this project" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: /^Remove Ben/u })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Leave project" }));
    await waitFor(() => expect(router.visits).toEqual(["/projects"]));
  });

  it("saves one company fact over another's change, and asks when it was the same one", async () => {
    const user = userEvent.setup();
    const stale = { ok: false, error: "changed", conflict: { now: null } };
    actions.companyFacts
      .mockResolvedValueOnce({ ok: true, value: { rows: [], version: 1 } })
      .mockResolvedValueOnce({
        ok: true,
        value: {
          rows: [{ lineId: "s", text: "sector: software" }],
          version: 2,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: {
          rows: [
            { lineId: "s", text: "sector: software" },
            { lineId: "t", text: "team_size: 4" },
          ],
          version: 4,
        },
      });
    actions.changeCompanyFact
      .mockResolvedValueOnce(stale)
      .mockResolvedValueOnce({
        ok: true,
        value: {
          rows: [
            { lineId: "s", text: "sector: software" },
            { lineId: "p", text: "place: buffalo-city" },
          ],
          version: 3,
        },
      })
      .mockResolvedValueOnce(stale);
    await room();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Based in" }),
      "buffalo-city",
    );
    await waitFor(() =>
      expect(actions.changeCompanyFact).toHaveBeenLastCalledWith(
        "token",
        "truckmap",
        "place: buffalo-city",
        2,
      ),
    );
    expect(screen.queryByRole("button", { name: "Use mine" })).toBeNull();
    const size = screen.getByRole("spinbutton", { name: "People on it" });
    await user.type(size, "3");
    await user.tab();
    expect(await screen.findByText(/changed to “4”/u)).toBeVisible();
    expect(screen.getByText(/Yours, “3”, isn’t saved/u)).toBeVisible();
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

  it("heads the room with its Stage ladder and the move that fills the next rung", async () => {
    await room(recordingRouter(), false);
    expect(await screen.findByRole("list", { name: /^Stage: / })).toBeVisible();
    // Rungs not reached stay blank: the bar's one button asks for a source.
    expect(screen.queryAllByText(/^From /u)).toHaveLength(0);
    // The team board is gone: no week, no who-has-what, no hand bar.
    expect(screen.queryByText(/Who has what/u)).toBeNull();
    expect(
      screen.queryByRole("textbox", { name: /Hand something/u }),
    ).toBeNull();
  });

  it("lists the funding open to it, read only, each linking to /funding", async () => {
    actions.fundingOpenTo.mockResolvedValue({
      ok: true,
      value: [
        {
          id: "43north",
          name: "43North",
          organizer: "43North",
          path: "/funding/43north",
          fit: "open",
          submitted: false,
        },
        {
          id: "launch-ny",
          name: "Launch NY",
          organizer: "Launch NY",
          path: "/funding/launch-ny",
          fit: "unknown",
          submitted: false,
        },
      ],
    });
    await room();
    const program = await screen.findByRole("link", { name: "43North" });
    expect(program).toHaveAttribute("href", "/funding/43north");
    expect(screen.getByText("Stated rules fit")).toBeVisible();
    expect(screen.getByText("Needs one answer")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Everything open on Funding" }),
    ).toHaveAttribute("href", "/funding");
    expect(screen.queryByRole("button", { name: /Take/u })).toBeNull();
  });

  it("says when nothing open fits its facts", async () => {
    actions.fundingOpenTo.mockResolvedValue({ ok: true, value: [] });
    await room();
    expect(
      await screen.findByText("Nothing open today fits its company facts."),
    ).toBeVisible();
  });

  it("reads the funding again once a company fact is kept", async () => {
    const user = userEvent.setup();
    actions.companyFacts.mockResolvedValue({
      ok: true,
      value: { rows: [], version: 1 },
    });
    actions.fundingOpenTo.mockResolvedValue({ ok: true, value: [] });
    actions.changeCompanyFact.mockResolvedValueOnce({
      ok: true,
      value: {
        rows: [{ lineId: "l1", text: "place: buffalo-city" }],
        version: 2,
      },
    });
    await room();
    await screen.findByText("Nothing open today fits its company facts.");
    const reads = actions.fundingOpenTo.mock.calls.length;
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Based in" }),
      "buffalo-city",
    );
    await waitFor(() =>
      expect(actions.fundingOpenTo.mock.calls.length).toBe(reads + 1),
    );
  });

  it("says it couldn't read the funding instead of saying nothing fits", async () => {
    actions.fundingOpenTo.mockResolvedValue({
      ok: false,
      error: "unavailable",
    });
    await room();
    expect(
      await screen.findByText(
        "Couldn’t read what’s open right now. Everything open is on Funding.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByText("Nothing open today fits its company facts."),
    ).toBeNull();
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

  it("opens for a teammate with its record and whose it is, never the owner's controls (12/15)", async () => {
    const user = userEvent.setup();
    actions.readYourProjects.mockResolvedValue({
      ok: true,
      value: {
        handle: "sam",
        name: "Sam",
        projects: [
          {
            project: project("truckmap", "TruckMap", "public"),
            role: "contributor",
            canDelete: false,
            ownerName: "Ada Okafor",
            team: { id: "t1", name: "Northside" },
            people: [{ uid: "sam", name: "You", photo: null }],
            agents: [],
            since: null,
          },
        ],
      },
    });
    render(
      <NextRouterFrame pathname="/b/ada/truckmap">
        <ProjectRoom
          page={{ ...projectPage(true), isOwner: false, role: "contributor" }}
          owner={{ reload }}
        />
      </NextRouterFrame>,
    );
    expect(
      await screen.findByText("Ada Okafor’s project · Northside"),
    ).toBeVisible();
    // Its whole record, the lines its owner hasn't shown anyone included.
    await user.click(screen.getByRole("button", { name: /^All / }));
    expect(screen.getByText("Fix the menu sync")).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
    for (const name of [
      "Project settings",
      "Share",
      "Add its address",
      "Add its site",
      "Delete this project",
    ]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });
});

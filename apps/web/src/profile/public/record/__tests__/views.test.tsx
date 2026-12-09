import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NOW, ownerPage, projectPage, visitorPage } from "./fixtures";

import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

const actions = vi.hoisted(() => ({
  addRepository: vi.fn(),
  repositoryCandidates: vi.fn(),
  setContact: vi.fn(),
  unlinkSource: vi.fn(),
  relinkSource: vi.fn(),
  readOwnPage: vi.fn(),
  readOwnProject: vi.fn(),
  projectShareLink: vi.fn(),
  setProjectShareLink: vi.fn(),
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

const { BuilderView } = await import("../BuilderView");
const { ProjectView } = await import("../ProjectView");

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

describe("BuilderView for a visitor", () => {
  it("shows who the builder is, how to reach them and their public projects", () => {
    frame(<BuilderView page={visitorPage} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Ada Okafor" }),
    ).toBeVisible();
    expect(
      screen.getByText("Makes tools for Buffalo food trucks."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Site · ada\.dev/u }),
    ).toHaveAttribute("href", "https://ada.dev/");
    expect(screen.getByRole("heading", { name: /^Live/u })).toBeVisible();
    const grid = screen.getByRole("table", { name: "Live" });
    expect(
      within(grid).getByRole("link", { name: "TruckMap" }),
    ).toHaveAttribute("href", "/b/ada/truckmap");
    expect(within(grid).getByText("Live")).toBeVisible();
    expect(within(grid).getByText("checked 3 hours ago")).toBeVisible();
  });

  it("offers no owner control and never a private project", () => {
    frame(<BuilderView page={{ ...ownerPage, isOwner: false }} />);
    expect(screen.queryByText("Ledger")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(
      screen.queryByRole("textbox", { name: "Add a repository or site" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: /Delete/u })).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("says plainly when nothing is public yet", () => {
    frame(<BuilderView page={{ ...visitorPage, projects: [] }} />);
    expect(screen.getByText("No public projects yet.")).toBeVisible();
  });
});

describe("BuilderView for its owner", () => {
  it("shows every project with no Public switch, the add box and the contact choice", async () => {
    actions.repositoryCandidates.mockResolvedValue({
      ok: true,
      value: [
        {
          fullName: "ada/menus",
          name: "menus",
          url: "https://github.com/ada/menus",
          commits30d: 12,
          pushedAt: null,
        },
      ],
    });
    frame(<BuilderView page={ownerPage} owner={{ reload }} />);
    expect(screen.getByText("Ledger")).toBeVisible();
    expect(screen.queryByRole("switch", { name: /to everyone$/u })).toBeNull();
    expect(
      screen.getByRole("textbox", { name: "Add a repository or site" }),
    ).toBeVisible();
    expect(
      await screen.findByRole("button", { name: "+ menus" }),
    ).toBeVisible();
    expect(
      screen.getByRole("combobox", { name: "How visitors reach you" }),
    ).toHaveValue("site");
  });

  it("says each project's one next step, and where to connect an agent", () => {
    frame(<BuilderView page={ownerPage} owner={{ reload }} />);
    expect(
      screen.getByText(/^Used next: someone other than you/u),
    ).toBeVisible();
    expect(screen.getByText(/^Live next: a production deploy/u)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Your agent" })).toBeVisible();
    expect(screen.getByLabelText("Your agent’s address")).toHaveTextContent(
      "/api/agent/mcp",
    );
    expect(screen.queryByText(/\/json$/u)).toBeNull();
  });

  it("adds a pasted repository and reads the page again", async () => {
    const user = userEvent.setup();
    actions.addRepository.mockResolvedValueOnce({
      ok: true,
      value: { projectId: "p9" },
    });
    frame(<BuilderView page={ownerPage} owner={{ reload }} />);
    await user.type(
      screen.getByRole("textbox", { name: "Add a repository or site" }),
      "github.com/ada/menus",
    );
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(actions.addRepository).toHaveBeenCalledWith(
      "token",
      "github.com/ada/menus",
    );
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("deletes a project with an Undo that brings it back", async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    client.deleteProjectLater.mockReturnValueOnce({
      undo,
      done: new Promise(() => undefined),
    });
    frame(<BuilderView page={ownerPage} owner={{ reload }} />);
    await user.click(screen.getByRole("button", { name: "Delete Ledger" }));
    expect(client.deleteProjectLater).toHaveBeenCalledWith("ledger");
    expect(screen.queryByText("Ledger")).toBeNull();
    const toast = said.say.mock.calls.at(-1)?.[0];
    expect(toast?.text).toBe("Ledger deleted");
    toast?.undo();
    expect(undo).toHaveBeenCalled();
    expect(await screen.findByText("Ledger")).toBeVisible();
  });
});

describe("ProjectView", () => {
  it("shows a visitor only published lines, each with its source and when it was checked", () => {
    frame(<ProjectView page={projectPage(false)} />);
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
  });

  it("offers a link instead of Public or a badge, and takes it back", async () => {
    const user = userEvent.setup();
    actions.projectShareLink.mockResolvedValue({
      ok: true,
      value: { link: null },
    });
    actions.setProjectShareLink
      .mockResolvedValueOnce({ ok: true, value: { link: "a".repeat(32) } })
      .mockResolvedValueOnce({ ok: true, value: { link: null } });
    frame(<ProjectView page={projectPage(true)} owner={{ reload }} />);
    expect(
      screen.queryByRole("switch", { name: "Show TruckMap to everyone" }),
    ).toBeNull();
    expect(screen.queryByText(/badge\.svg/u)).toBeNull();
    // Live: sharing it is the next step, offered once, under Next.
    const next = screen.getByRole("region", { name: "Next" });
    expect(next).toHaveTextContent(/^NextUsed next: someone other than you/u);
    expect(
      within(next).getByText(
        "Pages aren’t public right now. Share a project by its link.",
      ),
    ).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Make a link" })).toHaveLength(
      1,
    );
    await user.click(
      await screen.findByRole("button", { name: "Make a link" }),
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
      await screen.findByRole("button", { name: "Make a link" }),
    ).toBeVisible();
  });

  it("gives the owner a show or hide on every line, unlink and delete", async () => {
    const user = userEvent.setup();
    frame(<ProjectView page={projectPage(true)} owner={{ reload }} />);
    const hidden = screen.getByRole("switch", {
      name: "Show “Fix the menu sync” to visitors",
    });
    expect(hidden).not.toBeChecked();
    await user.click(hidden);
    expect(client.publishLines).toHaveBeenCalledWith("truckmap", ["e2"], true);
    expect(hidden).toBeChecked();
    expect(
      screen.getByRole("button", { name: "Unlink ada/truckmap" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Delete project" }),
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
    frame(<ProjectView page={projectPage(true)} owner={{ reload }} />);
    await user.click(
      screen.getByRole("button", { name: "Unlink ada/truckmap" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Unlink ada/truckmap" }),
      ).toBeNull(),
    );
    said.say.mock.calls.at(-1)?.[0].undo();
    await waitFor(() =>
      expect(actions.relinkSource).toHaveBeenCalledWith(
        "token",
        "truckmap",
        unlinked,
      ),
    );
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("deletes the project and returns to the builder's page", async () => {
    const user = userEvent.setup();
    const router = recordingRouter();
    client.deleteProjectLater.mockReturnValueOnce({
      undo: vi.fn(),
      done: Promise.resolve("deleted"),
    });
    frame(<ProjectView page={projectPage(true)} owner={{ reload }} />, router);
    await user.click(screen.getByRole("button", { name: "Delete project" }));
    expect(client.deleteProjectLater).toHaveBeenCalledWith("truckmap");
    expect(router.visits).toEqual(["/b/ada"]);
  });
});

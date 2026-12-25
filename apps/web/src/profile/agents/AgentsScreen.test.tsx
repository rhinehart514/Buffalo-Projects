import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import type { AgentsApi } from "./agentsApi";
import { AgentsBody, shareWords } from "./AgentsScreen";

import { readingsKey } from "@/profile/ownerData";
import { forgetOwnerReads, writeOwner } from "@/stores/ownerReads";
import type { AgentHelp } from "@/projectRecord/agentHelp";
import type { AgentsView } from "@/projectRecord/agentsContract";

const NOW = new Date().toISOString();
const view = (): AgentsView => ({
  agents: [
    {
      id: "k1",
      name: "Claude",
      via: "sign-in",
      scopes: ["read", "record", "sources"],
      projects: null,
      createdAt: NOW,
      lastUsedAt: NOW,
      lastRecordedAt: NOW,
      weeks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3],
      you: false,
    },
    {
      id: "k2",
      name: "Cursor",
      via: "key",
      scopes: ["read"],
      projects: [{ id: "p2", name: "Beta" }],
      createdAt: NOW,
      // It read a minute ago and recorded nothing: the row says so, like its chart.
      lastUsedAt: NOW,
      lastRecordedAt: null,
      weeks: Array.from({ length: 12 }, () => 0),
      you: false,
    },
  ],
  recent: [
    {
      id: "e1",
      projectId: "p1",
      projectName: "Alpha",
      agentId: "k1",
      agentName: "Claude",
      yours: true,
      kind: "deploy",
      title: "Shipped the login page",
      at: NOW,
    },
  ],
  projects: [
    { id: "p1", name: "Alpha" },
    { id: "p2", name: "Beta" },
  ],
  weeksEndAt: NOW,
});

function helpOf(commits: number, helped: number): AgentHelp {
  const weekly = Array.from({ length: 12 }, () => 0);
  const c = [...weekly];
  const a = [...weekly];
  c[11] = commits;
  a[11] = helped;
  return {
    commits: c,
    agentCommits: a,
    share: c.map((n, w) => (n ? (a[w] ?? 0) / n : null)),
    overall: commits ? helped / commits : null,
    agents: helped ? [{ agent: "Claude", commits: helped }] : [],
  };
}

function fakeApi(
  help: Record<string, AgentHelp> = { p1: helpOf(4, 1) },
): AgentsApi & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  return {
    calls,
    read: vi.fn(async () => view()),
    mint: vi.fn(async (input) => {
      calls.push(["mint", input]);
      return "bpk_new.secret";
    }),
    change: vi.fn(async (id, patch) => {
      calls.push(["change", id, patch]);
    }),
    revoke: vi.fn(async (id) => {
      calls.push(["revoke", id]);
    }),
    help: vi.fn(async () => help),
    readCalls: vi.fn(async () => ({
      calls: [],
      hours: null,
      hoursCapped: false,
      hourAt: NOW,
      at: NOW,
    })),
  };
}

function signedIn(api: AgentsApi) {
  return render(
    <AgentsBody api={api} uid="ana" ready onSignedOut={() => undefined} />,
  );
}

const rowOf = async (name: string) =>
  (await screen.findByRole("button", { name })).closest("tr")!;

it("draws each agent as a row of glyphs and charts: may, reaches, recorded, last, on", async () => {
  signedIn(fakeApi());
  const claude = await rowOf("Claude");
  expect(within(claude).getByRole("img", { name: "Claude" })).toBeVisible();
  expect(
    within(claude).getByRole("img", { name: "Connected by signing in" }),
  ).toBeVisible();
  expect(
    within(claude).getByRole("img", { name: "Read your projects" }),
  ).toBeVisible();
  expect(
    within(claude).getByRole("img", { name: "Connect sources" }),
  ).toBeVisible();
  expect(
    within(claude).getByRole("img", {
      name: "Not: create and pause projects",
    }),
  ).toBeVisible();
  expect(within(claude).getByText("All 2")).toBeVisible();
  expect(
    within(claude).getByRole("img", {
      name: "Claude added 6 updates in 12 weeks, 3 this week.",
    }),
  ).toBeVisible();
  expect(within(claude).getByText("today")).toBeVisible();
  expect(
    within(claude).getByRole("switch", {
      name: "Claude is on; switch it off",
    }),
  ).toBeChecked();

  const cursor = await rowOf("Cursor");
  expect(within(cursor).getByText("1 of 2")).toBeVisible();
  expect(
    within(cursor).getByRole("img", { name: "Reaches: Beta" }),
  ).toBeVisible();
  expect(
    within(cursor).getByRole("img", { name: "Connected with a key" }),
  ).toBeVisible();
  expect(
    within(cursor).getByRole("img", {
      name: "Cursor has added no updates yet",
    }),
  ).toBeVisible();
});

it("leads with four figures in a quiet week", async () => {
  signedIn(fakeApi());
  // The figure is said once as text and drawn again by its rolling digits.
  expect((await screen.findAllByText("25%"))[0]).toBeVisible();
  const lead = screen.getByRole("region", { name: "Your agents" });
  expect(within(lead).getByText("Active this week")).toBeVisible();
  expect(within(lead).getByText("Updates")).toBeVisible();
  expect(within(lead).getByText("Last update")).toBeVisible();
});

it("leads with one sentence when agents made most of a busy project", async () => {
  signedIn(fakeApi({ p1: helpOf(40, 30) }));
  expect(
    await screen.findByText("Agents helped make 3 in 4 changes to Alpha"),
  ).toBeVisible();
  const lead = screen.getByRole("region", { name: "Your agents" });
  expect(within(lead).queryByText("Active this week")).toBeNull();
});

it("says a share as a plain fraction when it is one", () => {
  expect(shareWords(0.77)).toBe("3 in 4");
  expect(shareWords(0.5)).toBe("1 in 2");
  expect(shareWords(0.58)).toBe("58% of");
});

it("opens a row beside the table to rename it and limit it to some projects", async () => {
  const user = userEvent.setup();
  const api = fakeApi();
  signedIn(api);
  await user.click(await screen.findByRole("button", { name: "Claude" }));
  const panel = screen.getByRole("dialog", { name: "Claude" });
  const name = within(panel).getByRole("textbox", { name: "Name" });
  await user.clear(name);
  await user.type(name, "Claude at work{Enter}");
  await waitFor(() =>
    expect(api.calls).toContainEqual([
      "change",
      "k1",
      { name: "Claude at work" },
    ]),
  );

  await user.click(
    within(panel).getByRole("checkbox", {
      name: "All my projects, now and later",
    }),
  );
  await user.click(within(panel).getByRole("checkbox", { name: "Alpha" }));
  await user.click(
    within(panel).getByRole("button", { name: "Limit to these" }),
  );
  await waitFor(() =>
    expect(api.calls).toContainEqual(["change", "k1", { projectIds: ["p1"] }]),
  );
});

it("switches an agent off the moment its switch is flipped, and keeps the row greyed", async () => {
  const user = userEvent.setup();
  const api = fakeApi();
  signedIn(api);
  const cursor = await rowOf("Cursor");
  await user.click(
    within(cursor).getByRole("switch", { name: "Cursor is on; switch it off" }),
  );
  await waitFor(() => expect(api.calls).toContainEqual(["revoke", "k2"]));
  const off = within(cursor).getByRole("switch", { name: "Cursor is off" });
  expect(off).not.toBeChecked();
  expect(cursor).toHaveAttribute("data-quiet");
});

it("makes a key with the permissions and projects picked, and shows it once", async () => {
  const user = userEvent.setup();
  const api = fakeApi();
  signedIn(api);
  await screen.findByRole("button", { name: "Claude" });
  await user.click(screen.getByRole("button", { name: "Connect an agent" }));
  await user.click(screen.getByRole("button", { name: "Make a key" }));
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Laptop");
  await user.click(
    screen.getByRole("checkbox", {
      name: "Add notes and updates to your projects",
    }),
  );
  await user.click(
    screen.getByRole("checkbox", { name: "All my projects, now and later" }),
  );
  await user.click(screen.getByRole("checkbox", { name: "Beta" }));
  await user.click(screen.getByRole("button", { name: "Make key" }));
  await waitFor(() =>
    expect(api.calls).toContainEqual([
      "mint",
      { label: "Laptop", scopes: ["read"], projectIds: ["p2"] },
    ]),
  );
  expect(await screen.findByText("bpk_new.secret")).toBeVisible();
});

it("opens the way to connect when there is no agent yet", async () => {
  const api = fakeApi();
  api.read = vi.fn(async () => ({ ...view(), agents: [] }));
  signedIn(api);
  expect(
    await screen.findByRole("region", { name: "Connect an agent" }),
  ).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
});

it("sends someone signed out to sign in", async () => {
  const api = fakeApi();
  const onSignedOut = vi.fn();
  render(<AgentsBody api={api} uid={null} ready onSignedOut={onSignedOut} />);
  await waitFor(() => expect(onSignedOut).toHaveBeenCalledOnce());
  expect(api.read).not.toHaveBeenCalled();
});

it("shows agent help from the readings another page already read, while its own read is on the way", async () => {
  for (const id of ["p1", "p2"]) {
    writeOwner("ana", readingsKey(id), { agentHelp: helpOf(4, 1) });
  }
  try {
    signedIn({ ...fakeApi(), help: () => new Promise(() => undefined) });
    expect((await screen.findAllByText("25%"))[0]).toBeVisible();
  } finally {
    forgetOwnerReads();
  }
});

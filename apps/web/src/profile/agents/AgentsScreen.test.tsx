import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import type { AgentsApi } from "./agentsApi";
import { AgentsBody } from "./AgentsScreen";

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

function fakeApi(): AgentsApi & { calls: unknown[][] } {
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
  };
}

function signedIn(api: AgentsApi) {
  return render(
    <AgentsBody api={api} uid="ana" ready onSignedOut={() => undefined} />,
  );
}

it("lists each agent with what it may do, what it reaches, and its twelve weeks", async () => {
  signedIn(fakeApi());
  const claude = (
    await screen.findByRole("heading", { name: "Claude" })
  ).closest("li")!;
  expect(within(claude).getByText("Signed in")).toBeVisible();
  expect(
    within(claude).getByText(
      "Read your projects · Add to the record · Connect sources",
    ),
  ).toBeVisible();
  expect(
    within(claude).getByText("All your projects, now and later"),
  ).toBeVisible();
  expect(
    within(claude).getByRole("img", {
      name: "6 events recorded in 12 weeks, 3 this week",
    }),
  ).toBeVisible();
  const cursor = screen.getByRole("heading", { name: "Cursor" }).closest("li")!;
  expect(within(cursor).getByText("Beta")).toBeVisible();
  expect(within(cursor).getByText(/^Nothing yet · added/u)).toBeVisible();
  expect(
    within(cursor).getByRole("img", {
      name: /^0 events recorded in 12 weeks/u,
    }),
  ).toBeVisible();
  expect(within(claude).getByText("Last recorded")).toBeVisible();
});

it("says what agents recorded lately, linking to the project", async () => {
  signedIn(fakeApi());
  expect(
    await screen.findByText("Recorded a deploy: Shipped the login page"),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Alpha" })).toHaveAttribute(
    "href",
    "/app?project=p1",
  );
});

it("renames an agent and limits it to some projects, in place", async () => {
  const user = userEvent.setup();
  const api = fakeApi();
  signedIn(api);
  const claude = (
    await screen.findByRole("heading", { name: "Claude" })
  ).closest("li")!;
  await user.click(within(claude).getByRole("button", { name: "Rename" }));
  const name = within(claude).getByRole("textbox", { name: "Name" });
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
    within(claude).getByRole("button", { name: "Choose projects" }),
  );
  await user.click(
    within(claude).getByRole("checkbox", {
      name: "All my projects, now and later",
    }),
  );
  await user.click(within(claude).getByRole("checkbox", { name: "Alpha" }));
  await user.click(
    within(claude).getByRole("button", { name: "Save projects" }),
  );
  await waitFor(() =>
    expect(api.calls).toContainEqual(["change", "k1", { projectIds: ["p1"] }]),
  );
});

it("switches an agent off only after asking", async () => {
  const user = userEvent.setup();
  const api = fakeApi();
  signedIn(api);
  const cursor = (
    await screen.findByRole("heading", { name: "Cursor" })
  ).closest("li")!;
  await user.click(within(cursor).getByRole("button", { name: "Switch off" }));
  expect(api.calls).toEqual([]);
  await user.click(
    within(cursor).getByRole("button", { name: "Switch Cursor off for good" }),
  );
  await waitFor(() => expect(api.calls).toContainEqual(["revoke", "k2"]));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: /^Connected/u })).toHaveFocus(),
  );
});

it("makes a key with the permissions and projects picked, and shows it once", async () => {
  const user = userEvent.setup();
  const api = fakeApi();
  signedIn(api);
  await screen.findByRole("heading", { name: "Claude" });
  await user.click(screen.getByRole("button", { name: "Make a key" }));
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Laptop");
  await user.click(screen.getByRole("checkbox", { name: "Add to the record" }));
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

it("sends someone signed out to sign in", async () => {
  const api = fakeApi();
  const onSignedOut = vi.fn();
  render(<AgentsBody api={api} uid={null} ready onSignedOut={onSignedOut} />);
  await waitFor(() => expect(onSignedOut).toHaveBeenCalledOnce());
  expect(api.read).not.toHaveBeenCalled();
});

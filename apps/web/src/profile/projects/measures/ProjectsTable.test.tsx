import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { expect, it } from "vitest";

import { measureViews } from "./charts";
import { ProjectsTable } from "./ProjectsTable";

import type { YourProject } from "@/profile/public/record/ownerActions";
import { readingsFrom, type ProjectReadings } from "@/projectRecord/readings";

const NOW = new Date("2026-12-15T04:30:00Z");

// The keyboard's row scrolls itself into view; jsdom has no layout.
Element.prototype.scrollIntoView ??= () => undefined;

// The table opens a project on Enter, so it needs an app router to render.
const router: AppRouterInstance = {
  back: () => undefined,
  forward: () => undefined,
  refresh: () => undefined,
  push: () => undefined,
  replace: () => undefined,
  prefetch: () => undefined,
};

function project(id: string, name: string): YourProject {
  return {
    project: {
      id,
      name,
      description: "",
      stage: "building",
      picture: null,
      visibility: "private",
      status: "active",
      lastSourcedAt: null,
      path: `/b/ada/${id}`,
      sources: [],
      facts: [],
      lines: [],
    },
    role: "owner",
    ownerName: null,
    team: null,
    people: [],
    agents: [],
    since: null,
  };
}

function readings(helped: number, commits: number): ProjectReadings {
  const repo = {
    id: "s1",
    projectId: "p1",
    kind: "repo" as const,
    key: "repo:github.com/ada/koda",
    label: "ada/koda",
    url: null,
    countsPublicly: true,
    attachedBy: { kind: "person" as const, id: "ada" },
    attachedAt: "2026-09-01T00:00:00.000Z",
  };
  const events = Array.from({ length: commits }, (_, i) => ({
    id: `e${i}`,
    projectId: "p1",
    kind: "commit" as const,
    title: "A commit",
    body: null,
    at: new Date(NOW.getTime() - (i + 1) * 3_600_000).toISOString(),
    recordedAt: NOW.toISOString(),
    actor: { kind: "source" as const, sourceId: "s1", adapter: "github" },
    holderId: null,
    sourceId: "s1",
    url: null,
    data: i < helped ? { agents: ["Claude" as const] } : null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  }));
  return readingsFrom([repo], events, NOW);
}

it("shows each project's agent help as the share of commits an agent co-wrote", () => {
  const agents = measureViews(readings(1, 4)).find((v) => v.key === "agents")!;
  expect(agents.value).toBe("25%");
  expect(agents.sub).toBe("with Claude");
  const none = measureViews(readings(0, 0)).find((v) => v.key === "agents")!;
  expect(none.value).toBe("–");
  expect(none.sub).toBe("no commits in 12 weeks");
});

it("sends Connect a source to Sources, and says where the room stands by Stage", () => {
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[project("p1", "Koda"), project("p2", "Quiet one")]}
        readings={{
          status: "ready",
          value: { p1: readings(3, 4), p2: readingsFrom([], [], NOW) },
        }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  for (const link of screen.getAllByRole("link", {
    name: "Connect a source",
  })) {
    expect(link).toHaveAttribute("href", "/sources");
  }
  expect(
    screen.getByRole("img", { name: "By Stage: 2 Building" }),
  ).toBeInTheDocument();
  // Rows sit under their Stage, which folds them away.
  expect(screen.getByRole("button", { name: /Building\s*2/u })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(screen.getByText("moving this week")).toBeInTheDocument();
});

it("walks Peek with the arrows, keeps one history entry, and Esc returns focus to the row", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "/projects");
  const start = window.history.length;
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[
          project("p1", "Koda"),
          project("p2", "Second"),
          project("p3", "Third"),
        ]}
        readings={{ status: "ready", value: {} }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  await user.click(screen.getByRole("link", { name: "Koda" }));
  expect(screen.getByRole("dialog", { name: "Koda" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/b/ada/p1");
  expect(
    screen.getAllByText(
      (_, node) => node?.textContent === "↑↓ move Esc closes",
    )[0],
  ).toBeInTheDocument();

  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("dialog", { name: "Second" })).toBeInTheDocument();
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("dialog", { name: "Third" })).toBeInTheDocument();
  await user.keyboard("{ArrowUp}");
  expect(screen.getByRole("dialog", { name: "Second" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/b/ada/p2");
  // Walking replaced the entry it pushed: one Back leaves Peek.
  expect(window.history.length).toBe(start + 1);
  const row = screen.getByRole("link", { name: "Second" }).closest("tr");
  expect(row).toHaveAttribute("data-selected");

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Second" })).toHaveFocus(),
  );
});

it("offers Delete in Peek, closing it onto the next row", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "/projects");
  const deleted: string[] = [];
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[project("p1", "Koda"), project("p2", "Second")]}
        readings={{ status: "ready", value: {} }}
        onRetry={() => undefined}
        onDelete={(item) => deleted.push(item.project.id)}
      />
    </AppRouterContext.Provider>,
  );
  await user.click(screen.getByRole("link", { name: "Koda" }));
  await user.click(screen.getByRole("button", { name: "Delete project" }));
  expect(deleted).toEqual(["p1"]);
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Second" })).toHaveFocus(),
  );
});

it("says once per row that nothing is connected, or that nothing counts work yet", () => {
  const site = {
    id: "s2",
    projectId: "p3",
    kind: "site" as const,
    key: "site:hono.dev",
    label: "hono.dev",
    url: "https://hono.dev/",
    countsPublicly: true,
    attachedBy: { kind: "person" as const, id: "ada" },
    attachedAt: "2026-09-01T00:00:00.000Z",
  };
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[project("p2", "An idea"), project("p3", "A site")]}
        readings={{
          status: "ready",
          value: {
            p2: readingsFrom([], [], NOW),
            p3: readingsFrom([site], [], NOW),
          },
        }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  expect(screen.getAllByText(/^Nothing connected yet\./u)).toHaveLength(1);
  expect(screen.getAllByText(/^Its site is checked\./u)).toHaveLength(1);
  // No cell repeats where a measure would come from.
  expect(screen.queryByText("From GitHub, Stripe or a store")).toBeNull();
  expect(
    screen.getAllByRole("link", { name: "Connect a source" }),
  ).toHaveLength(2);
});

it("reads as a dense board that says who sees it", () => {
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[project("p1", "Koda")]}
        readings={{ status: "ready", value: { p1: readings(0, 4) } }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  for (const name of [
    "Goal",
    "7 days",
    "12 weeks",
    "Pace",
    "Shipped",
    "Next move",
    "Checked",
  ]) {
    expect(
      screen.getByRole("columnheader", { name: new RegExp(name, "u") }),
    ).toBeInTheDocument();
  }
  expect(screen.queryByRole("columnheader", { name: /Health/u })).toBeNull();
  // A repo is linked; a commit read from it is the step still open.
  expect(screen.getByLabelText("0 of 2 toward Live")).toBeInTheDocument();
  expect(screen.getByText(/Only you/u)).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "People" })).toBeInTheDocument();
});

it("folds a Stage's rows away and takes them out of the keyboard's walk", async () => {
  const user = userEvent.setup();
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[project("p1", "Koda")]}
        readings={{ status: "ready", value: {} }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  await user.click(screen.getByRole("button", { name: /Building\s*1/u }));
  expect(screen.queryByRole("link", { name: "Koda" })).toBeNull();
  await user.click(screen.getByRole("button", { name: /Building\s*1/u }));
  expect(screen.getByRole("link", { name: "Koda" })).toBeInTheDocument();
});

it("opens a row's actions: its owner's moves, and the beta block that holds no data", async () => {
  const user = userEvent.setup();
  const moved: string[] = [];
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[project("p1", "Koda")]}
        readings={{ status: "ready", value: {} }}
        onRetry={() => undefined}
        onBackBurner={(item) => moved.push(item.project.id)}
      />
    </AppRouterContext.Provider>,
  );
  await user.click(screen.getByRole("button", { name: "Actions for Koda" }));
  expect(await screen.findByText("Beta users only")).toBeInTheDocument();
  // What it will reach is drawn, never offered as something to press.
  expect(screen.queryByRole("menuitem", { name: /Funding/u })).toBeNull();
  expect(screen.getByText(/Who sees it: only you/u)).toBeInTheDocument();
  await user.click(
    screen.getByRole("menuitem", { name: "Move to the back burner" }),
  );
  expect(moved).toEqual(["p1"]);
});

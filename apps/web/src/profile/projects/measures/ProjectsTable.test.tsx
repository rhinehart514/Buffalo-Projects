import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { expect, it, vi } from "vitest";

import { measureViews } from "./charts";
import { ProjectsTable } from "./ProjectsTable";
import { RowMenu } from "./RowMenu";

import type { YourProject } from "@/profile/public/record/ownerActions";
import { readingsFrom, type ProjectReadings } from "@/projectRecord/readings";

const NOW = new Date("2026-12-15T04:30:00Z");
const PEOPLE = [
  { uid: "ada", name: "Ada", photo: null },
  { uid: "sam", name: "Sam", photo: null },
];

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
    canDelete: true,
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

/** A tile's label by its first words. */
const label = (words: string) =>
  screen
    .queryAllByRole("term")
    .find((node) => node.textContent?.startsWith(words));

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
    expect(link).toHaveAttribute("href", "/projects?view=sources");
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
  const row = screen.getByRole("link", { name: "Second" }).closest("li");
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

it("labels what each tile says, and says who sees it", () => {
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
    "Last 12 weeks",
    "Latest",
    "Went live",
    "To the next Stage",
  ]) {
    expect(label(name)).toBeInTheDocument();
  }
  // A column a source feeds waits for that source; the newest evidence reads.
  for (const name of ["People", "Days with sales", "Money", "Pace", "Health"]) {
    expect(label(name)).toBeUndefined();
  }
  expect(screen.getByText("A commit")).toBeInTheDocument();
  // A repo is linked; a commit read from it is the step still open.
  expect(screen.getByLabelText("0 of 2 toward Live")).toBeInTheDocument();
  expect(screen.getByText(/Only you/u)).toBeInTheDocument();
  // Nobody else is on it or holds a move, so there is no view by person.
  expect(screen.queryByRole("radio", { name: "People" })).toBeNull();
});

it("adds Sales once a project in view has a payments source, and folds the ones with no source", async () => {
  const user = userEvent.setup();
  const stripe = {
    id: "s3",
    projectId: "p1",
    kind: "payments" as const,
    key: "payments:stripe:acct_1",
    label: "Stripe",
    url: null,
    countsPublicly: false,
    attachedBy: { kind: "person" as const, id: "ada" },
    attachedAt: "2026-09-01T00:00:00.000Z",
  };
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[
          project("p1", "github.com/ada/koda"),
          project("p2", "An idea"),
          project("p3", "Another"),
        ]}
        readings={{
          status: "ready",
          value: {
            p1: readingsFrom([stripe], [], NOW, { privateSources: true }),
            p2: readingsFrom([], [], NOW),
            p3: readingsFrom([], [], NOW),
          },
        }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  expect(label("Days with sales")).toBeInTheDocument();
  expect(label("People")).toBeUndefined();
  // Named by its repository's address, it reads as the repository.
  expect(screen.getByRole("link", { name: "koda" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "An idea" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "2 with no source" }));
  expect(screen.getByRole("link", { name: "An idea" })).toBeInTheDocument();
});

it("folds quiet projects inside their own Stage, whose count still includes them", async () => {
  const user = userEvent.setup();
  const live = (id: string, name: string): YourProject => {
    const item = project(id, name);
    return { ...item, project: { ...item.project, stage: "live" } };
  };
  const quiet = (sinceEvidence: number): ProjectReadings => ({
    ...readings(0, 4),
    sinceEvidence,
    quiet: true,
  });
  render(
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={[
          live("p1", "Moving"),
          live("p2", "Resting"),
          live("p3", "Asleep"),
          { ...project("p4", "Later"), people: PEOPLE },
        ]}
        readings={{
          status: "ready",
          value: {
            p1: readings(0, 4),
            p2: quiet(19),
            p3: quiet(66),
            p4: readings(0, 4),
          },
        }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>,
  );
  expect(
    screen.getByRole("img", { name: "By Stage: 1 Building, 3 Live" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Live\s*3/u })).toBeInTheDocument();
  const fold = screen.getByRole("button", { name: "2 quiet · 19 to 66 days" });
  // Under Live, before the next Stage starts.
  expect(
    fold.compareDocumentPosition(
      screen.getByRole("button", { name: /Building\s*1/u }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    screen.getByRole("img", { name: /^Resting: days with progress/u }),
  ).toBeInTheDocument();
  await user.click(fold);
  expect(screen.getByRole("link", { name: "Resting" })).toBeInTheDocument();
  // Someone else is on one of them now.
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

it("opens a row's actions: its owner's moves, and where to add from in Buffalo", async () => {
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
  expect(
    await screen.findByRole("menuitem", { name: "Funding" }),
  ).toHaveAttribute("href", "/funding");
  expect(screen.getByText(/Who sees it: only you/u)).toBeInTheDocument();
  await user.click(
    screen.getByRole("menuitem", { name: "Move to the back burner" }),
  );
  expect(moved).toEqual(["p1"]);
  // Choosing an item is not a click on its row: Peek stays shut.
  expect(screen.queryByRole("dialog", { name: "Koda" })).toBeNull();
});

it("shares a row with a team from its menu, and takes it out again", async () => {
  const user = userEvent.setup();
  const moves: string[] = [];
  const crew = {
    id: "t1",
    name: "Crew",
    role: "owner" as const,
    createdAt: NOW.toISOString(),
    organizationId: null,
  };
  const view = (inTeam: boolean) => (
    <RowMenu
      item={{ ...project("p1", "Koda"), team: inTeam ? crew : null }}
      onPeek={() => undefined}
      onHandOff={() => undefined}
      teams={[crew]}
      onTeam={(item, team, on) =>
        moves.push(`${item.project.id} ${team.name} ${on}`)
      }
    />
  );
  const { rerender } = render(view(false));
  await user.click(screen.getByRole("button", { name: "Actions for Koda" }));
  await user.click(
    await screen.findByRole("menuitem", { name: "Share with Crew" }),
  );
  rerender(view(true));
  await user.click(screen.getByRole("button", { name: "Actions for Koda" }));
  await user.click(
    await screen.findByRole("menuitem", { name: "Take out of Crew" }),
  );
  expect(moves).toEqual(["p1 Crew true", "p1 Crew false"]);
});

it("draws only the row whose readings changed when the board draws again", () => {
  const drawn: string[] = [];
  // A row's head says whose project it is each time it draws.
  const projects = Array.from({ length: 20 }, (_, i) => {
    const item: YourProject = {
      ...project(`p${i}`, `Project ${i}`),
      role: "viewer",
    };
    return Object.defineProperty(item, "ownerName", {
      get: () => {
        drawn.push(item.project.id);
        return null;
      },
    });
  });
  const board = (value: Record<string, ProjectReadings>) => (
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={projects}
        readings={{ status: "ready", value }}
        // New each time, as a page that draws again passes them.
        onRetry={() => undefined}
        onAdd={() => undefined}
      />
    </AppRouterContext.Provider>
  );
  const value = Object.fromEntries(
    projects.map((item) => [item.project.id, readings(0, 4)]),
  );
  const view = render(board(value));
  expect(new Set(drawn).size).toBe(20);
  drawn.length = 0;
  view.rerender(board({ ...value }));
  expect(drawn).toEqual([]);
  view.rerender(board({ ...value, p3: readings(0, 9) }));
  expect(new Set(drawn)).toEqual(new Set(["p3"]));
});

it("takes an agent off its row when its thirty minutes run out, with nothing new read", () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  const value = {
    p1: {
      ...readings(0, 4),
      presence: {
        agent: "Claude",
        label: "Claude",
        focus: "Fixing the oven timer",
        at: NOW.toISOString(),
      },
    },
  };
  const projects = [project("p1", "Koda")];
  const board = () => (
    <AppRouterContext.Provider value={router}>
      <ProjectsTable
        projects={projects}
        readings={{ status: "ready", value }}
        onRetry={() => undefined}
      />
    </AppRouterContext.Provider>
  );
  const view = render(board());
  expect(screen.getByText(/Fixing the oven timer/u)).toBeInTheDocument();
  vi.setSystemTime(NOW.getTime() + 31 * 60_000);
  view.rerender(board());
  expect(screen.queryByText(/Fixing the oven timer/u)).toBeNull();
  vi.useRealTimers();
});

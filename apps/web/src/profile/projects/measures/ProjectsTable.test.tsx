import { render, screen } from "@testing-library/react";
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
  expect(none.sub).toBe("no commits yet");
});

it("sends Connect a source to Sources, and sums agent help across projects", () => {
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
  // The band reads every project: 3 of 4 commits had an agent co-author.
  expect(
    screen.getByRole("img", {
      name: "Agent help: 75% of the work saved across your repositories had an AI agent as co-author.",
    }),
  ).toBeInTheDocument();
});

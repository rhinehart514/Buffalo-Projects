import { describe, expect, it } from "vitest";

import type { LegacyInput } from "./backfill";
import { planMigration, unsortedProjectId } from "./migrate";

const now = new Date(Date.UTC(2026, 11, 6, 12));

const input: LegacyInput = {
  projects: [
    {
      id: "radar",
      storageOwnerId: "ana",
      title: "Rodent Radar",
      githubRepoUrl: "ana/radar",
      coOwnerIds: ["ben"],
      collaboratorIds: ["guest"],
    },
    {
      id: "old",
      storageOwnerId: "ana2",
      title: "Old",
      githubRepoUrl: "ana/radar",
    },
    { id: "mine", storageOwnerId: "ana", title: "My Project" },
  ],
  grids: [],
  workEntries: [
    {
      id: "w1",
      ownerId: "ben",
      projectId: "radar",
      source: "manual",
      title: "Co-owner note",
    },
    {
      id: "w2",
      ownerId: "guest",
      source: "github_commit",
      title: "Viewer commit",
      repoName: "ana/radar",
    },
    {
      id: "w3",
      ownerId: "ana",
      source: "cli",
      title: "From the CLI",
      occurredAt: "2099-01-01T00:00:00Z",
    },
  ],
  checks: [],
  handoffs: [
    {
      id: "h1",
      ownerId: "ana",
      repo: "ana/radar",
      kind: "fix",
      status: "done",
      title: "Fix",
    },
  ],
};

describe("planMigration", () => {
  const plan = planMigration(input, { archive: [] }, now);
  const step = (id: string) => plan.steps.find((s) => s.id === id)!;

  it("routes a row only through someone who owns the target project", () => {
    expect(step("radar").events.map((e) => e.input.clientId)).toContain(
      "legacy-workentry-w1",
    );
    // A viewer's commit lands in the viewer's own Unsorted activity.
    expect(
      step(unsortedProjectId("guest")).events.map((e) => e.input.kind),
    ).toEqual(["commit"]);
  });

  it("keeps a shared repo on the first project and asks on the other", () => {
    expect(step("radar").sources.map((s) => s.key)).toEqual([
      "repo:github.com/ana/radar",
    ]);
    expect(step("old").sources).toEqual([]);
    expect(step("old").events.map((e) => e.input.kind)).toEqual(["question"]);
  });

  it("closes a done hand-off with a note that resolves the task's own loop", () => {
    const [task, done] = step("radar").events.filter((e) =>
      e.input.clientId.startsWith("legacy-handoff-h1"),
    );
    expect(task!.input.kind).toBe("task");
    expect(done!.input).toMatchObject({ kind: "note", resolves: task!.id });
    expect(done!.second).toBe(true);
  });

  it("drops dates in the future instead of failing the write", () => {
    const cli = step(unsortedProjectId("ana")).events[0]!;
    expect(cli.input.at).toBeUndefined();
    expect(cli.writer).toEqual({ as: "account-key", uid: "ana" });
  });

  it("asks about a placeholder unless a decision archives it", () => {
    expect(step("mine").events.map((e) => e.input.title)).toEqual([
      "Archive or rename this project?",
    ]);
    const decided = planMigration(input, { archive: ["mine"] }, now);
    const mine = decided.steps.find((s) => s.id === "mine")!;
    expect(mine.archive).toBe(true);
    expect(mine.events).toEqual([]);
  });

  it("plans the same ids every time", () => {
    const again = planMigration(input, { archive: [] }, now);
    expect(again.steps.flatMap((s) => s.events.map((e) => e.id))).toEqual(
      plan.steps.flatMap((s) => s.events.map((e) => e.id)),
    );
  });
});

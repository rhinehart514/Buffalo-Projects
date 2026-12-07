import { describe, expect, it } from "vitest";

import { composeTable, type TableInput } from "./tableModel";
import { latestProject, listRows } from "./WorkspaceModel";

import { NO_PAPERS } from "@/papers/contracts";
import type { ImportedProject } from "@/projectImport/github";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-11-24T15:00:00Z");

function repo(
  name: string,
  pushedAt: string,
  liveUrl: string | null,
): ImportedProject {
  return {
    fullName: `me/${name}`,
    name,
    owner: "me",
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl,
    liveUrlSource: null,
    liveStatus: liveUrl ? 200 : null,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt,
    commits30d: 1,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 0,
    people: ["me"],
    agents: [],
    stage: liveUrl ? "live" : "building",
    findings: [],
    commitsByDay: [],
  } satisfies ImportedProject;
}

function table(projects: ImportedProject[]) {
  const input: TableInput = {
    name: "Jacob",
    state: {
      login: "me",
      source: "oauth",
      projects,
      importedAt: "2026-11-24T08:00:00.000Z",
      choices: {},
    },
    checks: [],
    handoffs: [],
    exchanges: [],
    wants: NO_WANTS,
    papers: NO_PAPERS,
    nowMs: NOW,
  };
  return composeTable(input);
}

describe("the project /app opens", () => {
  it("is the one that moved last, wherever it sits in the list", () => {
    const model = table([
      repo("older", "2026-11-02T12:00:00Z", null),
      repo("newer", "2026-11-23T12:00:00Z", null),
      repo("oldest", "2026-10-01T12:00:00Z", null),
    ]);
    expect(latestProject(model.rows)?.id).toBe("me/newer");
  });

  it("is nothing when there is no project", () => {
    expect(latestProject(table([]).rows)).toBeNull();
  });
});

describe("a row in the list", () => {
  it("says where each project stands and what last moved it", () => {
    const model = table([
      repo("site", "2026-11-23T12:00:00Z", "https://site.dev"),
      repo("draft", "2026-11-23T12:00:00Z", null),
    ]);
    const words = Object.fromEntries(
      listRows(model.rows).map((row) => [row.id, row.product?.word]),
    );
    expect(words).toEqual({ "me/site": "Live", "me/draft": "Building" });
  });
});

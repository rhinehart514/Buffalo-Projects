import { describe, expect, it } from "vitest";

import { commitsByDay, type ImportedProject } from "./github";
import type { ImportState } from "./model";
import {
  type GridFinders,
  gridProjects,
  profileGridRows,
  skillsFor,
} from "./profileGrid";
import { namedProject } from "./named";

function project(overrides: Partial<ImportedProject> = {}): ImportedProject {
  return {
    fullName: "me/app",
    name: "app",
    owner: "me",
    ownerIsOrg: false,
    private: true,
    description: null,
    topics: [],
    languages: ["TypeScript"],
    liveUrl: "https://app.example.org",
    liveUrlSource: "homepage",
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: ["s", "f"],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-10-28T00:00:00Z",
    commits30d: 3,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 2,
    commitsByDay: [1, 2],
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    ...overrides,
  };
}

function state(
  projects: ImportedProject[],
  choices: ImportState["choices"],
): ImportState {
  return {
    login: "me",
    importedAt: "2026-11-04T00:00:00Z",
    source: "oauth",
    projects,
    choices,
  };
}

const finders: GridFinders = {
  jobsForSkill: async (skill) => ({
    basis: skill,
    total: skill === "python" ? 40 : 7,
    items: [{ id: "j1", title: "Engineer", detail: "M&T", href: "/jobs/j1" }],
  }),
  builderEvents: async () => ({
    basis: "Builder events, 30 days",
    total: 2,
    items: [],
  }),
};

describe("gridProjects", () => {
  const live = project({ fullName: "me/live", name: "live" });
  const hidden = project({ fullName: "me/hidden", name: "hidden" });
  const privateOnly = project({ fullName: "me/mine", name: "mine" });
  const input = state([live, hidden, privateOnly], {
    "me/live": { show: true, public: true },
    "me/hidden": { show: false, public: true },
    "me/mine": { show: true },
  });

  it("shows visitors only what the owner made public and kept on the grid", () => {
    expect(
      gridProjects(input, "public").map((row) => row.project.name),
    ).toEqual(["live"]);
  });

  it("shows the owner every project on their grid, public or not", () => {
    const rows = gridProjects(input, "owner");
    expect(rows.map((row) => [row.project.name, row.isPublic])).toEqual([
      ["live", true],
      ["mine", false],
    ]);
  });
});

describe("profileGridRows", () => {
  it("puts back-burner work last and leads jobs with the language Buffalo asks for most", async () => {
    const rows = await profileGridRows(
      state(
        [
          project({ fullName: "me/parked", name: "parked", commits30d: 90 }),
          project({
            fullName: "me/busy",
            name: "busy",
            commits30d: 10,
            languages: ["TypeScript", "Python"],
          }),
        ],
        {
          "me/parked": { show: true, public: true, backBurner: true },
          "me/busy": { show: true, public: true },
        },
      ),
      "public",
      finders,
    );
    expect(rows.map((row) => row.title)).toEqual(["busy", "parked"]);
    expect(rows[0]?.jobs).toMatchObject({ basis: "Python", total: 40 });
    expect(rows[1]?.backBurner).toBe(true);
  });

  it("never links a private repository for contributors", async () => {
    const [row] = await profileGridRows(
      state([project({ private: true })], {
        "me/app": { show: true, public: true },
      }),
      "public",
      finders,
    );
    expect(row?.repoUrl).toBeNull();
  });

  it("reads an import from before daily counts as an empty trend", async () => {
    const legacy = project();
    delete legacy.commitsByDay;
    const [row] = await profileGridRows(
      state([legacy], { "me/app": { show: true, public: true } }),
      "public",
      finders,
    );
    expect(row?.commitsByDay).toEqual([]);
  });
});

describe("skillsFor", () => {
  it("keeps only languages a job posting can ask for, in order", () => {
    expect(skillsFor({ languages: ["MDX", "Python", "TypeScript"] })).toEqual([
      { language: "Python", skill: "python" },
      { language: "TypeScript", skill: "typescript" },
    ]);
    expect(skillsFor({ languages: ["CSS"] })).toEqual([]);
  });
});

describe("commitsByDay", () => {
  it("returns 30 days ending today, oldest first", () => {
    const days = commitsByDay(
      new Map([
        ["2026-11-04", 3],
        ["2026-10-06", 1],
      ]),
      new Date("2026-11-04T15:00:00Z"),
    );
    expect(days).toHaveLength(30);
    expect(days[0]).toBe(1);
    expect(days[29]).toBe(3);
  });
});

describe("things made without a repository", () => {
  const idea = namedProject(
    { name: "Campus Plate", line: "Leftover dining-hall food, shared." },
    new Date("2026-11-13T00:00:00Z"),
  );
  const kept = namedProject(
    { name: "Notes", line: "Private notes." },
    new Date("2026-11-13T00:00:00Z"),
  );
  const input: ImportState = {
    ...state([], {
      [idea.fullName]: { show: true, public: true },
      [kept.fullName]: { show: true },
    }),
    linked: [idea, kept],
  };

  it("shows visitors an idea the owner made public, with its own line, and never a GitHub link", async () => {
    const rows = await profileGridRows(input, "public", finders);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      title: "Campus Plate",
      line: "Leftover dining-hall food, shared.",
      repoUrl: null,
      liveUrl: null,
    });
  });
});

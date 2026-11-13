import type { ProjectCheck } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import type { ImportState } from "./model";
import { gridStatements } from "./statements";

const IMPORTED = "2026-11-10T06:00:00.000Z";

function project(overrides: Partial<ImportedProject> = {}): ImportedProject {
  return {
    fullName: "me/app",
    name: "app",
    owner: "me",
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: "https://app.example.org/",
    liveUrlSource: "homepage",
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-09T22:00:00Z",
    commits30d: 12,
    commitsCapped: false,
    agentCommits30d: 4,
    activeDays30d: 6,
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    ...overrides,
  };
}

function state(
  projects: ImportedProject[],
  choices: ImportState["choices"] = {},
): ImportState {
  return {
    login: "me",
    importedAt: IMPORTED,
    source: "oauth",
    projects,
    choices,
  };
}

const check: ProjectCheck = {
  repo: "me/app",
  analysis: "buyers",
  verdict: "50% buy",
  tone: "if",
  detail: "",
  source: "",
  simulated: true,
  runAt: "2026-10-20T12:00:00.000Z",
  runBy: "Claude",
};

describe("gridStatements", () => {
  it("says what the nightly import saw, checked at the import", () => {
    const statements = gridStatements(
      state([
        project({
          lastDeploy: {
            environment: "Production",
            state: "failure",
            at: "2026-11-08T10:00:00Z",
          },
        }),
      ]),
      [],
    );
    expect(statements.map((item) => [item.id, item.says, item.holds])).toEqual([
      ["me/app#site", "app.example.org answered.", true],
      [
        "me/app#commits",
        "12 commits on 6 days in the last 30, 4 by agents.",
        true,
      ],
      ["me/app#deploy", "The last Production deploy failed.", false],
    ]);
    expect(new Set(statements.map((item) => item.checkedAt))).toEqual(
      new Set([Date.parse(IMPORTED)]),
    );
  });

  it("uses the owner's name, skips hidden projects and preview addresses", () => {
    const statements = gridStatements(
      state(
        [
          project({ liveStatus: 503 }),
          project({ fullName: "me/hidden", name: "hidden" }),
          project({
            fullName: "me/preview",
            name: "preview",
            liveUrl: "https://preview-a1b2c3d4e-me.vercel.app",
            commits30d: 0,
          }),
        ],
        {
          "me/app": { show: true, title: "Rodent Radar" },
          "me/hidden": { show: false },
        },
      ),
      [],
    );
    expect(statements.map((item) => `${item.about}: ${item.says}`)).toEqual([
      "Rodent Radar: app.example.org returned 503.",
      "Rodent Radar: 12 commits on 6 days in the last 30, 4 by agents.",
    ]);
  });

  it("keeps an agent check as its own dated, attributed statement", () => {
    const [, , agent] = gridStatements(state([project()]), [
      check,
      { ...check, repo: "someone/else" },
    ]);
    expect(agent).toMatchObject({
      id: "me/app#check-buyers",
      says: "Buyers: 50% buy.",
      standsBehind: "Claude (unchecked)",
      checkedAt: Date.parse(check.runAt),
      simulated: true,
      holds: true,
    });
  });

  it("stands behind the recorded poster, not the typed name", () => {
    const [, , agent] = gridStatements(state([project()]), [
      {
        ...check,
        runBy: "tasha's script",
        postedBy: { kind: "key", id: "me", name: "Me's API key" },
      },
    ]);
    expect(agent?.standsBehind).toBe("Me's API key");
  });
});

describe("commit wording", () => {
  it("reads capped counts and all-agent months plainly", () => {
    const [, commits] = gridStatements(
      state([
        project({ commits30d: 100, commitsCapped: true, agentCommits30d: 100 }),
      ]),
      [],
    );
    expect(commits?.says).toBe(
      "100+ commits on 6 days in the last 30, all by agents.",
    );
  });
});

describe("what a Record leads with", () => {
  const ok = {
    environment: "Production",
    state: "success",
    at: "2026-11-08T10:00:00Z",
  };

  it("leaves out a successful deploy when the site was opened, keeps it otherwise", () => {
    const ids = gridStatements(
      state([
        project({ lastDeploy: ok }),
        project({
          fullName: "me/api",
          name: "api",
          liveUrl: null,
          lastDeploy: ok,
        }),
      ]),
      [],
    ).map((item) => item.id);
    expect(ids).not.toContain("me/app#deploy");
    expect(ids).toContain("me/api#deploy");
  });

  it("puts the busiest project first", () => {
    const [first] = gridStatements(
      state([
        project(),
        project({ fullName: "me/busy", name: "busy", commits30d: 90 }),
      ]),
      [],
    );
    expect(first?.about).toBe("busy");
  });
});

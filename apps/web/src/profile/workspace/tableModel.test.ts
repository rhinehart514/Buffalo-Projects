import { describe, expect, it } from "vitest";

import { composeTable, type TableInput } from "./tableModel";

import {
  applyMove,
  openExchange,
  receiveQuestion,
  recordOpen,
} from "@/exchanges/core";
import { NO_PAPERS } from "@/papers/contracts";
import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-11-24T15:00:00Z");
const at = (day: number, hour = 15) => new Date(Date.UTC(2026, 10, day, hour));

function project(over: Partial<ImportedProject>): ImportedProject {
  return {
    fullName: "me/puckapi",
    name: "puckapi",
    owner: "me",
    ownerIsOrg: false,
    private: false,
    description: "A free hockey stats API",
    topics: [],
    languages: [],
    liveUrl: "https://puckapi.dev",
    liveUrlSource: null,
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-23T12:00:00Z",
    commits30d: 12,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 4,
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    commitsByDay: [0, 3, 0, 5, 4, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    ...over,
  };
}

const state = (projects: ImportedProject[]): ImportState => ({
  login: "me",
  source: "oauth",
  projects,
  importedAt: "2026-11-24T08:00:00.000Z",
  choices: {},
});

const base: TableInput = {
  name: "Jacob",
  state: state([project({})]),
  checks: [],
  handoffs: [],
  exchanges: [],
  wants: NO_WANTS,
  papers: NO_PAPERS,
  nowMs: NOW,
};

const share = (who: string, day: number) =>
  openExchange(
    {
      kind: "share",
      subject: "puckapi",
      with: { kind: "person", name: who },
      about: { projectId: "me/puckapi" },
      sent: true,
    },
    `share-${who}`,
    at(day),
  );

describe("the projects table", () => {
  it("starts a project as private, with sending it as the next thing", () => {
    const [row] = composeTable(base).rows;
    expect(row).toMatchObject({
      name: "puckapi",
      shared: { word: "Private", tone: "quiet" },
      opensTotal: 0,
      people: [],
      fits: null,
      next: { text: "Send it to someone" },
      needsYou: false,
    });
    expect(row?.opens).toHaveLength(12);
  });

  it("says who it was sent to, counts their opens by week, and lifts the row when one is new", () => {
    const tasha = recordOpen(
      recordOpen(share("Tasha Okafor", 10), at(12)),
      at(23),
    );
    const table = composeTable({
      ...base,
      exchanges: [tasha, share("Mika Laine", 20)],
    });
    const [row] = table.rows;
    expect(row?.shared).toEqual({ word: "Opened by 1 of 2", tone: "good" });
    expect(row?.opensTotal).toBe(2);
    expect(row?.opens.at(-1)).toBe(1);
    expect(row?.opens.at(-2)).toBe(1);
    expect(row?.people.map((person) => person.initials)).toEqual(["TO", "ML"]);
    expect(row?.needsYou).toBe(true);
    expect(row?.next.text).toBe("Tasha Okafor opened puckapi 2 times.");
    expect(table.readout.map((item) => item.text)).toEqual([
      "1 project",
      "2 opens this month",
      "0 opportunities fit",
    ]);
  });

  it("puts a question that isn't about a project on its own row, on the plate", () => {
    const table = composeTable({
      ...base,
      exchanges: [
        receiveQuestion(
          { from: "Priya Shah", question: "Free in January?" },
          "q1",
          at(24, 14),
        ),
      ],
    });
    expect(table.rows.map((row) => [row.name, row.needsYou])).toEqual([
      ["Not about one project", true],
      ["puckapi", false],
    ]);
  });

  it("names the first role a project fits and how many more", () => {
    const role = (jobTitle: string) => ({
      projectId: "p1",
      projectTitle: "Puckapi",
      jobTitle,
      employer: "Moog",
      location: "East Aurora",
      kind: "Full-time",
      path: `/jobs/${jobTitle.toLowerCase().replace(/\s+/g, "-")}`,
      because: ["api"],
    });
    const table = composeTable({
      ...base,
      roles: [role("API Engineer"), role("Platform Engineer")],
    });
    expect(table.rows[0]?.fits).toEqual({ word: "API Engineer", more: 1 });
    expect(table.rows[0]?.fitLines).toHaveLength(2);
    expect(table.calls.map((call) => [call.name, call.state.word])).toEqual([
      ["API Engineer", "Fits"],
      ["Platform Engineer", "Fits"],
    ]);
  });
});

describe("people", () => {
  it("gathers everything with one person, leads with whoever asked, and counts their opens", () => {
    const tasha = recordOpen(share("Tasha Okafor", 10), at(24, 14));
    const asked = receiveQuestion(
      { from: "Tasha Okafor", question: "Can we use it for the rec league?" },
      "q1",
      at(24, 14),
      { projectId: "me/puckapi" },
    );
    const table = composeTable({
      ...base,
      exchanges: [share("Mika Laine", 20), tasha, asked],
    });
    const [first, second] = table.people;
    expect(first).toMatchObject({
      name: "Tasha Okafor",
      initials: "TO",
      sub: "through puckapi",
      opensTotal: 1,
      lastOpen: "1 h ago",
    });
    expect(first?.question?.question).toBe(
      "Tasha Okafor asks: Can we use it for the rec league?",
    );
    expect(first?.lines.map((line) => line.lead)).toEqual([
      "puckapi, sent to Tasha Okafor",
    ]);
    expect(second?.name).toBe("Mika Laine");
  });

  it("is empty until something is sent or asked", () => {
    expect(composeTable(base).people).toEqual([]);
  });
});

describe("calls", () => {
  it("marks a role you noted applying to, and lists doors for what you're after", () => {
    const applied = applyMove(
      openExchange(
        {
          kind: "application",
          subject: "API Engineer",
          with: { kind: "organization", name: "Moog" },
          sent: true,
        },
        "p1",
        at(20),
      ),
      { did: "answered", note: "Interview." },
      "owner",
      at(22),
    );
    const table = composeTable({
      ...base,
      exchanges: [applied],
      wants: { wants: ["skill"], terms: {}, saidAt: at(20).toISOString() },
      roles: [
        {
          projectId: "p1",
          projectTitle: "puckapi",
          jobTitle: "API Engineer",
          employer: "Moog",
          location: "East Aurora",
          kind: "Full-time",
          path: "/jobs/api-engineer",
          because: [],
        },
      ],
    });
    expect(table.calls[0]?.state).toEqual({ word: "Heard back", tone: "good" });
    expect(table.calls.at(-1)).toMatchObject({
      id: "suny-erie-free",
      state: { word: "Ready", tone: "good" },
      external: true,
    });
    expect(table.askWants).toBe(false);
  });
});

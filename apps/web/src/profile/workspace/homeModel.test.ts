import type { Handoff } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { composeHome } from "./homeModel";

import { applyMove, openExchange } from "@/exchanges/core";
import { NO_PAPERS } from "@/papers/contracts";
import { NO_WANTS } from "@/wants/contracts";

import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";

// A Tuesday morning in Buffalo: the build night is tonight.
const NOW = Date.parse("2026-11-10T14:00:00Z");

function days(counts: Record<number, number>): number[] {
  // index 29 is today
  return Array.from({ length: 30 }, (_, index) => counts[29 - index] ?? 0);
}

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
    liveUrl: "https://app.example.org",
    liveUrlSource: "homepage",
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-11-09T22:00:00Z",
    commits30d: 10,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 3,
    commitsByDay: days({ 0: 4, 1: 6 }),
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    ...overrides,
  };
}

function state(projects: ImportedProject[]): ImportState {
  return {
    login: "me",
    importedAt: "2026-11-10T06:00:00.000Z",
    source: "oauth",
    projects,
    choices: {},
  };
}

function handoff(overrides: Partial<Handoff> = {}): Handoff {
  return {
    id: "h1",
    repo: "me/radar",
    kind: "fix",
    title: "Fix the failing deploys",
    brief: "",
    status: "queued",
    createdAt: "2026-11-10T07:00:00Z",
    ...overrides,
  };
}

const radar = project({
  fullName: "me/radar",
  name: "radar",
  liveUrl: "https://radar.example.org",
  liveStatus: 503,
  commits30d: 15,
  commitsByDay: days({ 3: 5, 4: 6, 5: 4 }),
});

describe("composeHome", () => {
  it("asks about what broke, offers it to an agent, and sums the month", () => {
    const home = composeHome({
      name: "Jacob Rhinehart",
      state: state([project(), radar]),
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home.connected).toBe(true);
    expect(home.questions).toHaveLength(1);
    expect(home.questions[0]).toMatchObject({
      question: "radar.example.org returns 503.",
      yes: "Hand it to your agent",
      onYes: { kind: "handoff", repo: "me/radar" },
    });
    expect(home.groundLine).toBe("25 commits across 2 projects in 30 days.");
    expect(home.series.at(-1)).toBe(4);
    expect(home.night?.label).toBe("Tonight · 6–9 pm");
    expect(home.pickUp?.statement).toBe(
      "radar stopped Saturday, 15 commits in.",
    );
  });

  it("stops asking once an agent holds the fix, and says who has it", () => {
    const home = composeHome({
      name: "Jacob",
      state: state([project(), radar]),
      checks: [],
      handoffs: [handoff({ status: "claimed", claimedBy: "cli:mac-mini" })],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home.questions).toEqual([]);
    expect(home.withAgent).toMatchObject({
      statement: "radar: Fix the failing deploys",
      detail: "mac-mini has it.",
    });
  });

  it("leads the record with what holds and shows what broke as broken", () => {
    const home = composeHome({
      name: "Jacob",
      state: state([project(), radar]),
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home.staysTrue.statement).toBe(
      "radar: 15 commits on 3 days in the last 30, today.",
    );
    expect(
      home.staysTrue.groups.map((group) => [
        group.about,
        group.lines.map((line) => [line.says, line.holds]),
      ]),
    ).toEqual([
      [
        "app",
        [
          ["app.example.org answered.", true],
          ["10 commits on 3 days in the last 30.", true],
        ],
      ],
      ["radar", [["radar.example.org returned 503.", false]]],
    ]);
    expect(home.staysTrue.more).toBeUndefined();
  });

  it("invites a builder with no import to connect, without inventing anything", () => {
    const home = composeHome({
      name: "Ada",
      state: null,
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home).toMatchObject({ connected: false, questions: [] });
    expect(home.staysTrue.groups).toEqual([]);
    expect(home.series.every((count) => count === 0)).toBe(true);
  });
});

describe("composeHome dates", () => {
  it("names the next night and marks the month in Buffalo time", () => {
    const wednesday = Date.parse("2026-11-11T14:00:00Z");
    const home = composeHome({
      name: "A",
      state: null,
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: wednesday,
    });
    expect(home.night?.label).toBe("Tuesday, Nov 17 · 6–9 pm");
    expect(home.marks).toEqual([
      "Oct 13",
      "Oct 21",
      "Oct 28",
      "Nov 4",
      "Today",
    ]);
  });
});

describe("composeHome record length", () => {
  it("lists four projects and links the rest", () => {
    const many = Array.from({ length: 6 }, (_, index) =>
      project({ fullName: `me/p${index}`, name: `p${index}` }),
    );
    const home = composeHome({
      name: "A",
      state: state(many),
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home.staysTrue.groups).toHaveLength(4);
    expect(home.staysTrue.more).toEqual({
      label: "2 more on your record",
      href: "/app/import",
    });
  });

  it("asks what a new person is after before anything else, and works without GitHub", () => {
    const home = composeHome({
      name: "Dana",
      state: null,
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home.wants).toMatchObject({ ask: true, chosen: [], line: "" });
    expect(home.staysTrue.statement).toBe("Nothing to stand behind yet.");
  });

  it("asks again once what they said has gone old", () => {
    const said = (daysAgo: number) =>
      composeHome({
        name: "Dana",
        state: null,
        checks: [],
        handoffs: [],
        exchanges: [],
        wants: {
          wants: ["clients"],
          terms: {},
          saidAt: new Date(NOW - daysAgo * 86_400_000).toISOString(),
        },
        papers: NO_PAPERS,
        nowMs: NOW,
      }).wants;
    expect(said(3)).toMatchObject({ ask: false, line: "Taking on clients." });
    expect(said(31)).toMatchObject({
      ask: true,
      prompt: "You said this 31 days ago. Still true?",
    });
  });

  it("puts another person's answer ahead of a nightly finding, and lists what waits on them", () => {
    const at = (daysAgo: number) => new Date(NOW - daysAgo * 86_400_000);
    const answered = applyMove(
      openExchange(
        {
          kind: "ask",
          subject: "Is Controls Engineer still open?",
          with: { kind: "organization", name: "Moog" },
          sent: true,
        },
        "a1",
        at(4),
      ),
      { did: "answered", note: "Yes, through December." },
      "link",
      at(1),
    );
    const unsigned = openExchange(
      {
        kind: "agreement",
        subject: "Booking page for the shop",
        with: { kind: "person", name: "Dana Reyes" },
        terms: {
          work: "A booking page.",
          amountCents: 150_000,
          payWithinDays: 30,
        },
        sent: true,
      },
      "g1",
      at(2),
    );
    const home = composeHome({
      name: "Jacob",
      state: state([project(), radar]),
      checks: [],
      handoffs: [],
      exchanges: [answered, unsigned],
      wants: NO_WANTS,
      papers: NO_PAPERS,
      nowMs: NOW,
    });
    expect(home.questions.map((item) => item.question)).toEqual([
      "Moog answered: Yes, through December.",
      "radar.example.org returns 503.",
    ]);
    expect(home.questions[0]?.onYes).toEqual({
      kind: "seen",
      exchangeId: "a1",
    });
    expect(home.waiting).toEqual([
      {
        label: "Dana Reyes · waiting for 2 days",
        statement: "Booking page for the shop",
        figure: "$1,500",
        detail: "Not signed yet.",
      },
    ]);
    expect(
      home.staysTrue.groups.find((group) => group.about === "Moog")?.lines[0],
    ).toMatchObject({
      says: "Is Controls Engineer still open? Moog said Nov 9: Yes, through December.",
      behind: "Moog · said yesterday",
    });
  });

  it("shows what is open for what they want, with the figure, the source and what is missing", () => {
    const home = composeHome({
      name: "Dana",
      state: null,
      checks: [],
      handoffs: [],
      exchanges: [],
      wants: {
        wants: ["clients"],
        terms: {},
        saidAt: new Date(NOW).toISOString(),
      },
      papers: {
        papers: [
          { kind: "countyVendorList", saidAt: new Date(NOW).toISOString() },
        ],
      },
      nowMs: NOW,
    });
    expect(home.open.lead).toBe("5 things are open to you. 2 are ready now.");
    expect(home.open.rows[0]).toMatchObject({
      id: "freelance-contract",
      figure: "30 days",
      note: undefined,
    });
    expect(home.open.rows.find((row) => row.id === "ub-quote")).toMatchObject({
      figure: "Under $50,000",
      detail: "UB Purchasing · read Nov 10",
      note: "Missing: a state vendor ID, a tax form and an insurance certificate.",
    });
    expect(home.open.papers.map((paper) => [paper.name, paper.held])).toEqual([
      ["State vendor ID", false],
      ["Tax form", false],
      ["Insurance certificate", false],
      ["Erie County vendor list", true],
      ["MWBE or SDVOB certification", false],
    ]);
  });

  it("says so when nothing is verified for a want, and shows nothing before any want", () => {
    const base = {
      name: "Dana",
      state: null,
      checks: [],
      handoffs: [],
      exchanges: [],
      papers: NO_PAPERS,
      nowMs: NOW,
    };
    expect(composeHome({ ...base, wants: NO_WANTS }).open).toMatchObject({
      lead: "Say what you’re after and this fills in.",
      rows: [],
    });
    const said = { terms: {}, saidAt: new Date(NOW).toISOString() };
    expect(
      composeHome({ ...base, wants: { ...said, wants: ["money"] } }).open.lead,
    ).toBe("Nothing verified for what you’re after yet.");
    expect(
      composeHome({ ...base, wants: { ...said, wants: ["job", "money"] } }).open
        .nothingFor,
    ).toBe("Nothing verified yet for money to start.");
  });
});

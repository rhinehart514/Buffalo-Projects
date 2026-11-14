import { describe, expect, it } from "vitest";

import { agenda, dayWord, peopleGroups, personStatus } from "./listsModel";
import { plural } from "./modelShared";
import { composeTable, type TableInput } from "./tableModel";

import {
  applyMove,
  openExchange,
  receiveQuestion,
  recordOpen,
} from "@/exchanges/core";
import { NO_PAPERS } from "@/papers/contracts";
import type { ImportedProject } from "@/projectImport/github";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-11-24T15:00:00Z");
const at = (day: number, hour = 15) => new Date(Date.UTC(2026, 10, day, hour));

const repo = {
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
  commits30d: 0,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 0,
  people: ["me"],
  agents: [],
  stage: "live",
  findings: [],
  commitsByDay: [],
} satisfies ImportedProject;

const base: TableInput = {
  name: "Jacob",
  state: {
    login: "me",
    source: "oauth",
    projects: [repo],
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

describe("people, grouped by what is waiting", () => {
  it("puts a waiting question first, then who opened, then the rest", () => {
    const opened = recordOpen(share("Tasha Okafor", 20), at(22, 14));
    const asked = receiveQuestion(
      { from: "Mika Laine", question: "Can we use it?" },
      "q-mika",
      at(23),
    );
    const groups = peopleGroups(
      composeTable({
        ...base,
        exchanges: [share("Sam Friend", 21), opened, asked],
      }).people,
    );
    expect(
      groups.map((group) => [group.key, group.people.map((p) => p.name)]),
    ).toEqual([
      ["yours", ["Mika Laine"]],
      ["opened", ["Tasha Okafor"]],
      ["rest", ["Sam Friend"]],
    ]);
  });

  it("says the one word worth scanning for", () => {
    const opened = recordOpen(share("Tasha Okafor", 20), at(22, 14));
    const asked = receiveQuestion(
      { from: "Mika Laine", question: "Can we use it?" },
      "q-mika",
      at(23),
    );
    const people = composeTable({
      ...base,
      exchanges: [share("Sam Friend", 21), opened, asked],
    }).people;
    const status = (name: string) =>
      personStatus(people.find((p) => p.name === name)!);
    expect(status("Mika Laine")).toEqual({
      word: "Yours to answer",
      tone: "yours",
    });
    expect(status("Sam Friend").word).toBe("Not opened yet");
  });

  it("leaves out groups with nobody in them", () => {
    expect(peopleGroups([])).toEqual([]);
  });
});

describe("calls as an agenda", () => {
  const event = {
    id: "e1",
    name: "Build Night",
    host: "469 Franklin",
    date: "2026-11-26",
    href: "/events/e1",
    image: "/events/e1.jpg",
  };

  it("says nothing was chosen until it was, and nothing again after it is taken back", () => {
    const going = openExchange(
      {
        kind: "application",
        subject: "Build Night",
        with: { kind: "organization", name: "469 Franklin" },
        sent: true,
      },
      "going",
      at(22),
    );
    const word = (exchanges: TableInput["exchanges"]) =>
      composeTable({ ...base, events: [event], exchanges }).calls[0]?.state
        .word;
    expect(word([])).toBe("Going?");
    expect(word([going])).toBe("Going");
    expect(
      word([applyMove(going, { did: "withdrawn" }, "owner", at(23))]),
    ).toBe("Going?");
  });

  it("groups events by day, soonest first, and moves a past one to the end", () => {
    const same = { ...event, id: "e3", name: "After Hours" };
    const later = { ...event, id: "e2", name: "Later", date: "2027-02-01" };
    const plan = agenda(
      composeTable({ ...base, events: [later, event, same] }).calls,
      NOW,
    );
    expect(
      plan.upcoming.map((day) => [day.day, day.calls.map((c) => c.id)]),
    ).toEqual([
      ["2026-11-26", ["e1", "e3"]],
      ["2027-02-01", ["e2"]],
    ]);
    const past = agenda(
      composeTable({ ...base, events: [event] }).calls,
      Date.parse("2026-11-28T15:00:00Z"),
    );
    expect(past.upcoming).toEqual([]);
    expect(past.past.map((call) => call.id)).toEqual(["e1"]);
  });

  it("keeps ways in apart from what is dated", () => {
    const plan = agenda(
      composeTable({
        ...base,
        events: [event],
        wants: { wants: ["clients"], terms: {}, saidAt: at(20).toISOString() },
      }).calls,
      NOW,
    );
    expect(plan.waysIn.length).toBeGreaterThan(0);
    expect(plan.waysIn.every((call) => call.kind === "rule")).toBe(true);
    expect(plan.upcoming.flatMap((day) => day.calls.map((c) => c.id))).toEqual([
      "e1",
    ]);
  });

  it("names today and tomorrow, then the weekday", () => {
    expect(dayWord("2026-11-24", NOW)).toBe("Today");
    expect(dayWord("2026-11-25", NOW)).toBe("Tomorrow");
    expect(dayWord("2026-11-26", NOW)).toBe("Thursday");
  });
});

describe("plurals", () => {
  it("says one of a thing in the singular", () => {
    expect(plural(1, "open")).toBe("open");
    expect(plural(0, "open")).toBe("opens");
    expect(plural(1, "person", "people", true)).toBe("1 person");
    expect(plural(2, "person", "people", true)).toBe("2 people");
  });
});

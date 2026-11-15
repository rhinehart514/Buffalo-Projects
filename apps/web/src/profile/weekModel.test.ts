import { describe, expect, it } from "vitest";

import { composeTable, type TableInput } from "./tableModel";
import { composeWeek, daysFrom } from "./weekModel";

import { openExchange, receiveQuestion, recordOpen } from "@/exchanges/core";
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

const event = (id: string, date: string) => ({
  id,
  name: `Night ${id}`,
  host: "469 Franklin",
  date,
  href: `/events/${id}`,
  image: null,
});

describe("this week", () => {
  it("runs seven days from today in Buffalo", () => {
    expect(daysFrom("2026-11-24")).toEqual([
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
    ]);
    const week = composeWeek(composeTable(base));
    expect(week.days[0]).toMatchObject({ day: "2026-11-24", today: true });
    expect(week.days).toHaveLength(7);
  });

  it("puts each event on its day and leaves out what falls outside the week", () => {
    const week = composeWeek(
      composeTable({
        ...base,
        events: [
          event("a", "2026-11-26"),
          event("b", "2026-12-09"),
          event("c", "2026-11-26"),
        ],
      }),
    );
    expect(week.days[2]?.events.map((call) => call.id)).toEqual(["a", "c"]);
    expect(week.eventCount).toBe(2);
    expect(week.goingCount).toBe(0);
    // What falls after the seven days is listed under them, soonest first.
    expect(week.later.map((call) => call.id)).toEqual(["b"]);
  });

  it("runs the band from today through the last event, two weeks at least and six at most", () => {
    expect(composeWeek(composeTable(base)).band).toHaveLength(14);
    const week = composeWeek(
      composeTable({ ...base, events: [event("far", "2026-12-24")] }),
    );
    expect(week.band).toHaveLength(31);
    expect(week.band[0]).toMatchObject({ day: "2026-11-24", today: true });
    expect(week.band.at(-1)?.events.map((call) => call.id)).toEqual(["far"]);
    const farther = composeWeek(
      composeTable({ ...base, events: [event("year", "2027-03-01")] }),
    );
    expect(farther.band).toHaveLength(42);
  });

  it("puts a question waiting on you on today, and who has your work underneath", () => {
    const sent = openExchange(
      {
        kind: "share",
        subject: "puckapi",
        with: { kind: "person", name: "Tasha Okafor" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "share-tasha",
      at(20),
    );
    const asked = receiveQuestion(
      { from: "Mika Laine", question: "Can we use it?" },
      "q-mika",
      at(23),
    );
    const week = composeWeek(
      composeTable({
        ...base,
        exchanges: [recordOpen(sent, at(22)), asked],
      }),
    );
    expect(week.yours.map((item) => item.sub)).toEqual(["Mika Laine"]);
    expect(week.yours[0]?.href).toBe("/app?view=people&person=mika-laine");
    expect(week.waiting.map((person) => person.name)).toEqual(["Tasha Okafor"]);
    expect(week.projects.map((row) => row.name)).toEqual(["puckapi"]);
  });
});

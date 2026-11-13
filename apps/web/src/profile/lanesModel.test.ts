import { describe, expect, it } from "vitest";

import { callLanes, personLanes } from "./lanesModel";
import { composeTable, type TableInput } from "./tableModel";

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

describe("lanes by person", () => {
  it("puts the project on the day they opened it, and the question on today", () => {
    const opened = recordOpen(share("Mika Laine", 20), at(22, 14));
    const asked = receiveQuestion(
      { from: "Mika Laine", question: "Can we use it?" },
      "q-mika",
      at(23),
    );
    const [lane] = personLanes(
      composeTable({ ...base, exchanges: [opened, asked] }),
    );
    expect(lane?.person.name).toBe("Mika Laine");
    expect(lane?.marks).toMatchObject([{ name: "puckapi", back: 2 }]);
    expect(lane?.marks[0]?.href).toBe("/app/project/me/puckapi");
    expect(lane?.yourMove).toBe(true);
  });

  it("leaves a person who has not opened anything with an empty lane", () => {
    const [lane] = personLanes(
      composeTable({ ...base, exchanges: [share("Tasha Okafor", 20)] }),
    );
    expect(lane?.marks).toEqual([]);
    expect(lane?.yourMove).toBe(false);
  });
});

describe("lanes by call", () => {
  const event = {
    id: "e1",
    name: "Build Night",
    host: "469 Franklin",
    date: "2026-11-26",
    href: "/events/e1",
    image: "/events/e1.jpg",
  };

  it("sits the project on the day it was noted and the cover on the event's day", () => {
    const going = openExchange(
      {
        kind: "application",
        subject: "Build Night",
        with: { kind: "organization", name: "469 Franklin" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "going",
      at(22),
    );
    const [lane] = callLanes(
      composeTable({ ...base, events: [event], exchanges: [going] }),
    );
    expect(lane?.marks).toMatchObject([{ name: "puckapi", back: 2 }]);
    expect(lane?.cover).toMatchObject({ days: 2, image: "/events/e1.jpg" });
  });

  it("puts a cover alone when nothing is being brought, and nothing for a far event", () => {
    const far = { ...event, id: "e2", name: "Later", date: "2027-02-01" };
    const lanes = callLanes(composeTable({ ...base, events: [far, event] }));
    expect(lanes.map((lane) => lane.id)).toEqual(["e1", "e2"]);
    expect(lanes[0]?.marks).toEqual([]);
    expect(lanes[0]?.cover?.days).toBe(2);
    expect(lanes[1]?.cover).toBeNull();
  });
});

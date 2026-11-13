import { describe, expect, it } from "vitest";

import { callLanes, personLanes } from "./lanesModel";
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

describe("a person's lane across several projects", () => {
  const second = {
    ...repo,
    fullName: "me/example-domain",
    name: "Example Domain",
  };
  const withTwo: TableInput = {
    ...base,
    state: { ...base.state!, projects: [repo, second] },
  };

  it("keeps a question on the project it was asked about", () => {
    const first = openExchange(
      {
        kind: "share",
        subject: "Example Domain",
        with: { kind: "person", name: "Pat Doe" },
        about: { projectId: "me/example-domain" },
        sent: true,
      },
      "share-a",
      at(18),
    );
    const asked = receiveQuestion(
      { from: "Pat Doe", question: "Can we use it?" },
      "q-pat",
      at(19),
      { projectId: "me/example-domain" },
    );
    // Sent a second project afterwards: the question must not move to it.
    const later = openExchange(
      {
        kind: "share",
        subject: "puckapi",
        with: { kind: "person", name: "Pat Doe" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "share-b",
      at(22),
    );
    const [lane] = personLanes(
      composeTable({ ...withTwo, exchanges: [first, asked, later] }),
    );
    expect(lane?.person.askedAbout).toBe("Example Domain");
    expect(lane?.person.projects.map((project) => project.name)).toEqual([
      "puckapi",
      "Example Domain",
    ]);
    expect(lane?.person.sub).toBe("through puckapi and 1 more");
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
    expect(lane?.cover).toMatchObject({
      days: 2,
      host: "469 Franklin",
      image: "/events/e1.jpg",
    });
  });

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

  it("puts a cover alone when nothing is being brought, and nothing for a far event", () => {
    const far = { ...event, id: "e2", name: "Later", date: "2027-02-01" };
    const lanes = callLanes(composeTable({ ...base, events: [far, event] }));
    expect(lanes.map((lane) => lane.id)).toEqual(["e1", "e2"]);
    expect(lanes[0]?.marks).toEqual([]);
    expect(lanes[0]?.cover?.days).toBe(2);
    expect(lanes[1]?.cover).toBeNull();
  });
});

describe("calls for what the person is after", () => {
  it("keeps the kind they need first, even when an event is on the track", () => {
    const soon = {
      id: "e1",
      name: "Build Night",
      host: "469 Franklin",
      date: "2026-11-26",
      href: "/events/e1",
      image: null,
    };
    const lanes = callLanes(
      composeTable({
        ...base,
        events: [soon],
        wants: { wants: ["clients"], terms: {}, saidAt: at(20).toISOString() },
      }),
    );
    expect(lanes[0]?.call.kind).toBe("rule");
    expect(lanes.at(-1)?.id).toBe("e1");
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

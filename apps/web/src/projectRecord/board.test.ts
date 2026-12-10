import type {
  Actor,
  EventKind,
  RecordEvent,
  RecordLoop,
  RecordSource,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { boardOf, type BoardInput } from "./board";

import type { FundingProgram } from "@/funding/contracts";

const NOW = new Date("2026-12-10T17:00:00Z");
const MAYA = "uid-maya";
const DEV = "uid-dev";

let serial = 0;
function event(
  kind: EventKind,
  actor: Actor,
  at: string,
  title: string,
  extra: Partial<RecordEvent> = {},
): RecordEvent {
  serial += 1;
  return {
    id: `e${serial}`,
    projectId: "p1",
    kind,
    title,
    body: null,
    at,
    recordedAt: at,
    actor,
    holderId:
      actor.kind === "person"
        ? actor.id
        : actor.kind === "agent"
          ? actor.holderId
          : null,
    sourceId: actor.kind === "source" ? actor.sourceId : null,
    url: null,
    data: null,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
    ...extra,
  };
}

const maya: Actor = { kind: "person", id: MAYA };
const mayasClaude: Actor = {
  kind: "agent",
  keyId: "k1",
  holderId: MAYA,
  label: "Claude",
};
const repo: Actor = { kind: "source", sourceId: "s1", adapter: "github" };

const SOURCE: RecordSource = {
  id: "s1",
  projectId: "p1",
  kind: "repo",
  key: "github.com/x/rentcheck",
  label: "x/rentcheck",
  url: "https://github.com/x/rentcheck",
  countsPublicly: false,
  attachedBy: maya,
  attachedAt: "2026-12-01T00:00:00Z",
};

const base = {
  organizer: { name: "Fixture Fund", url: "https://fixture.example/" },
  summary: "A fixture program.",
  sourceUrl: "https://fixture.example/program",
  applyUrl: "https://fixture.example/apply",
  opensAt: null,
  checkedAt: "2026-12-07",
  facts: [
    {
      field: "award",
      text: "Up to $5,000.",
      quote: "awards of up to $5,000 to each company",
    },
  ],
} as const;

const PROGRAMS: FundingProgram[] = [
  {
    ...base,
    id: "city-grant",
    name: "City Grant",
    kind: "grant",
    status: "deadline",
    deadline: "2027-01-15",
    rules: [
      {
        kind: "place",
        places: ["buffalo-city"],
        line: "Only inside City of Buffalo limits.",
        quote: "awards of up to $5,000 to each company",
      },
    ],
  },
  {
    ...base,
    id: "anyone-loan",
    name: "Anyone Loan",
    kind: "loan",
    status: "rolling",
    deadline: null,
    rules: [],
  },
  {
    ...base,
    id: "photonics",
    name: "Photonics Only",
    kind: "accelerator",
    status: "upcoming",
    deadline: null,
    opensAt: "2027-01-11",
    rules: [
      {
        kind: "sector",
        sectors: ["photonics"],
        line: "Optics, photonics or imaging only.",
        quote: "awards of up to $5,000 to each company",
      },
    ],
  },
];

function input(over: Partial<BoardInput> = {}): BoardInput {
  return {
    viewer: MAYA,
    memberIds: [DEV, MAYA],
    people: {
      [MAYA]: { name: "Maya Ortiz", initials: "MO", photo: null },
      [DEV]: { name: "Dev Patel", initials: "DP", photo: null },
    },
    agents: new Map([[MAYA, ["Claude"]]]),
    events: [],
    sources: [SOURCE],
    loops: [],
    programs: PROGRAMS,
    facts: {},
    submitted: new Set(),
    projectName: "rentcheck",
    projectId: "p1",
    now: NOW,
    ...over,
  };
}

describe("boardOf", () => {
  it("gives each person a lane, the viewer first, and the sources their own", () => {
    const board = boardOf(input());
    expect(board.lanes.map((lane) => lane.key)).toEqual([MAYA, DEV, "sources"]);
    expect(board.lanes[0]?.name).toBe("You");
    expect(board.lanes[0]?.agents).toEqual(["Claude"]);
  });

  it("calls nobody You when an agent reads it", () => {
    const loop: RecordLoop = {
      id: "l1",
      projectId: "p1",
      kind: "task",
      needs: "any",
      title: "Call the landlord",
      state: "open",
      openedBy: maya,
      openedAt: "2026-12-09T12:00:00Z",
      openEventId: "e0",
      claim: null,
      outcome: null,
      closedBy: null,
      closedAt: null,
      evidence: [],
      revision: 1,
      assignee: { holderId: MAYA, label: null },
    };
    const board = boardOf(input({ viewer: null, loops: [loop] }));
    expect(board.lanes.map((lane) => lane.key)).toEqual([DEV, MAYA, "sources"]);
    expect(board.lanes.some((lane) => lane.you)).toBe(false);
    expect(board.lanes[1]?.name).toBe("Maya Ortiz");
    expect(board.items[0]?.holder).toEqual({
      uid: MAYA,
      name: "Maya Ortiz",
      initials: "MO",
      you: false,
    });
  });

  it("counts a person's own and their agents' work in their lane, by day", () => {
    const board = boardOf(
      input({
        events: [
          event("note", maya, "2026-12-09T15:00:00Z", "Called two landlords"),
          event(
            "finding",
            mayasClaude,
            "2026-12-10T15:00:00Z",
            "Pricing page 404s",
          ),
          event("commit", repo, "2026-12-10T14:00:00Z", "load filings"),
          event("note", maya, "2026-11-20T15:00:00Z", "Too old to count"),
        ],
      }),
    );
    const mine = board.lanes[0];
    expect(mine?.total).toBe(2);
    expect(mine?.week.at(-1)).toBe(1);
    expect(mine?.week.at(-2)).toBe(1);
    expect(mine?.done).toMatchObject({
      title: "Pricing page 404s",
      by: "Claude",
    });
    const sources = board.lanes.find((lane) => lane.key === "sources");
    expect(sources?.total).toBe(1);
    expect(sources?.done?.by).toBe("x/rentcheck");
    expect(board.lanes[1]?.total).toBe(0);
  });

  it("keeps each person's newest Next, and only a person's", () => {
    const board = boardOf(
      input({
        events: [
          event("next", maya, "2026-12-08T15:00:00Z", "Old plan"),
          event(
            "next",
            maya,
            "2026-12-09T15:00:00Z",
            "Reach East in by Jan 10",
          ),
        ],
      }),
    );
    expect(board.lanes[0]?.next?.text).toBe("Reach East in by Jan 10");
    expect(board.lanes[0]?.total).toBe(0);
    expect(board.lanes[1]?.next).toBeNull();
  });

  it("has no sources lane before a source is attached", () => {
    const board = boardOf(input({ sources: [] }));
    expect(board.lanes.some((lane) => lane.key === "sources")).toBe(false);
  });

  it("shows who has what, and says when an item went quiet", () => {
    const loop: RecordLoop = {
      id: "l1",
      projectId: "p1",
      kind: "task",
      needs: "any",
      title: "Apply to City Grant",
      state: "open",
      openedBy: maya,
      openedAt: "2026-12-01T12:00:00Z",
      openEventId: "e0",
      claim: null,
      outcome: null,
      closedBy: null,
      closedAt: null,
      evidence: [],
      revision: 1,
      assignee: { holderId: DEV, label: null },
    };
    const board = boardOf(input({ loops: [loop] }));
    expect(board.items).toEqual([
      expect.objectContaining({
        title: "Apply to City Grant",
        holder: { uid: DEV, name: "Dev Patel", initials: "DP", you: false },
        quietDays: 9,
      }),
    ]);
    const tile = board.money.tiles.find((each) => each.id === "city-grant");
    expect(tile?.taken?.holder?.name).toBe("Dev Patel");
  });

  it("counts money only by what the confirmed facts meet", () => {
    const none = boardOf(input());
    expect(none.money).toMatchObject({
      open: 1,
      unknown: 2,
      total: 3,
      noFacts: true,
    });

    const said = boardOf(
      input({ facts: { place: "buffalo-city", sector: "software" } }),
    );
    expect(said.money).toMatchObject({ open: 2, unknown: 0, noFacts: false });
    expect(said.money.tiles.map((tile) => tile.id)).toEqual(["city-grant"]);
    expect(said.money.tiles[0]?.due).toEqual({ what: "closes", days: 36 });
  });
});

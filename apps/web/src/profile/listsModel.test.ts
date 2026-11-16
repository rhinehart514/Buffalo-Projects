import { describe, expect, it } from "vitest";

import {
  fitReason,
  matchableRoles,
  matchState,
  peopleGroups,
  personLinks,
  personStatus,
  personWord,
} from "./listsModel";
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
      ["sent", ["Sam Friend"]],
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

describe("a person's links", () => {
  it("tells what happened to each link, in order, from the records", () => {
    let sent = share("Tasha Okafor", 20);
    sent = recordOpen(sent, at(21, 14));
    sent = recordOpen(sent, at(22, 16));
    // Looked at since: the record's line says when it went.
    const looked = { ...sent, seenAt: at(23).toISOString() };
    const table = composeTable({ ...base, exchanges: [looked] });
    const tasha = table.people[0]!;
    const [link] = personLinks(tasha, table.rows, table.away);
    expect(link).toMatchObject({
      project: "puckapi",
      sentOn: "Nov 20",
      opens: 2,
      live: true,
    });
    expect(link!.steps.map((step) => step.what)).toEqual([
      "Sent",
      "Opened",
      "Opened again",
    ]);
    expect(link!.steps[1]!.when).toBe("Nov 21, 9:00 AM");
  });

  it("folds many opens into the first, a count, and the last", () => {
    let sent = share("Tasha Okafor", 10);
    for (const day of [11, 12, 13, 14, 15, 16]) {
      sent = recordOpen(sent, at(day));
    }
    // Opens nobody has looked at yet: the line doesn't carry the day it went,
    // so the history starts at the first open rather than guess it.
    const table = composeTable({ ...base, exchanges: [sent] });
    const [link] = personLinks(table.people[0]!, table.rows, table.away);
    expect(link!.sentOn).toBeNull();
    expect(link!.steps.map((step) => step.what)).toEqual([
      "Opened",
      "Opened 4 more times",
      "Last opened",
    ]);
    expect(link!.steps[1]!.when).toBe("Nov 12 to Nov 15");
  });

  it("says a link was taken back, and the row says when it went", () => {
    const fresh = share("Sam Friend", 21);
    const back = applyMove(fresh, { did: "withdrawn" }, "owner", at(23));
    const open = composeTable({ ...base, exchanges: [fresh] });
    const sam = open.people[0]!;
    expect(personWord(sam, personLinks(sam, open.rows, open.away)).word).toBe(
      "Sent Nov 21",
    );
    const closed = composeTable({ ...base, exchanges: [back] });
    const [link] = personLinks(closed.people[0]!, closed.rows, closed.away);
    expect(link!.live).toBe(false);
    expect(link!.steps.at(-1)).toEqual({
      when: "Nov 23",
      what: "Link taken back",
    });
  });
});

describe("why a role fits", () => {
  const role = {
    id: "/jobs/1",
    kind: "job",
    name: "Bike mechanic",
    from: "Campus Wheelworks · Buffalo",
    withProject: "Grant Street Bike Repair",
    state: { word: "Fits", tone: "yours" },
    score: null,
    mark: null,
    apply: { role: "Bike mechanic", employer: "Campus Wheelworks" },
    next: "Open the role",
    meta: "shares bike, repair",
    href: "/jobs/1",
    external: false,
  } as const;

  it("marks the words the project and the title share, and what the work shows", () => {
    const parts = fitReason({ ...role, score: { met: 3, of: 5 } });
    expect(parts?.map((part) => part.text).join("")).toBe(
      "Grant Street Bike Repair and the title both say bike and repair. Your work shows 3 of the 5 things it asks for.",
    );
    expect(parts?.filter((part) => part.mark).map((part) => part.text)).toEqual(
      ["bike", "repair", "3 of the 5"],
    );
  });

  it("gives no reason when the match holds none", () => {
    expect(fitReason({ ...role, meta: undefined })).toBeNull();
  });

  it("keeps a private project's roles out until it is let out", () => {
    const table = composeTable(base);
    const row = table.rows.find((one) => one.projectId)!;
    const mine = { ...role, withProject: row.name };
    const privateRow = {
      ...row,
      sharing: { ...row.sharing, level: "private" as const },
    };
    const linkRow = {
      ...row,
      sharing: { ...row.sharing, level: "link" as const },
    };
    expect(matchableRoles([mine], [privateRow])).toEqual([]);
    expect(matchableRoles([mine], [linkRow])).toEqual([mine]);
    expect(matchState(privateRow, 0).kept).toBe(true);
    expect(matchState(linkRow, 2).text).toBe("2 roles fit");
    expect(matchState(linkRow, 0).text).toBe("Matched. Nothing fits it yet");
  });
});

describe("an event's state", () => {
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
});

describe("plurals", () => {
  it("says one of a thing in the singular", () => {
    expect(plural(1, "open")).toBe("open");
    expect(plural(0, "open")).toBe("opens");
    expect(plural(1, "person", "people", true)).toBe("1 person");
    expect(plural(2, "person", "people", true)).toBe("2 people");
  });
});

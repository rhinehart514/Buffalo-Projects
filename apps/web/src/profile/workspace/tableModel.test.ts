import { describe, expect, it } from "vitest";

import { ANYONE, composeTable, type TableInput } from "./tableModel";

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
  it("gives a project added by its address a row like any other", () => {
    const shop = project({
      fullName: "link/ziggys.example.com",
      name: "Ziggy's",
      owner: "link",
      liveUrl: "https://ziggys.example.com",
      commits30d: 0,
      people: [],
      // A failed deploy would be a fault on a repository; a page has none.
      deployHistory: ["f", "f", "f"],
    });
    const table = composeTable({
      ...base,
      state: {
        ...state([project({})]),
        linked: [shop],
        choices: {
          "link/ziggys.example.com": {
            show: true,
            picture: "https://firebasestorage.googleapis.com/v0/b/x/o/pic",
          },
        },
      },
    });
    expect(table.rows.map((row) => row.name)).toEqual(["puckapi", "Ziggy's"]);
    expect(table.rows[1]).toMatchObject({
      linked: true,
      domain: "ziggys.example.com",
      // The owner's own picture is shown in place of the page's.
      picture: "https://firebasestorage.googleapis.com/v0/b/x/o/pic",
      next: { text: "Send it to someone" },
    });
  });

  it("lists an event coming up, and which project is being brought to it", () => {
    const event = {
      id: "e1",
      name: "Build Night",
      host: "469 Franklin",
      date: "2026-11-25",
      href: "/events/e1",
      image: "/events/e1.jpg",
    };
    const open = composeTable({ ...base, events: [event] }).calls[0];
    expect(open).toMatchObject({
      name: "Build Night",
      from: "469 Franklin · Nov 25",
      state: { word: "Open" },
      image: "/events/e1.jpg",
      bring: { event: "Build Night", host: "469 Franklin" },
      withProject: null,
    });
    const going = composeTable({
      ...base,
      events: [event],
      exchanges: [
        openExchange(
          {
            kind: "application",
            subject: "Build Night",
            with: { kind: "organization", name: "469 Franklin" },
            about: { projectId: "me/puckapi" },
            sent: true,
          },
          "going",
          at(20),
        ),
      ],
    }).calls[0];
    expect(going).toMatchObject({
      state: { word: "Going", tone: "good" },
      withProject: "puckapi",
      bring: undefined,
    });
  });

  it("puts someone waiting on an answer ahead of news of an open", () => {
    const opened = recordOpen(share("Mika Laine", 20), at(24, 14));
    const asked = {
      ...receiveQuestion(
        { from: "Tasha Okafor", question: "Can we use it?" },
        "q-tasha",
        at(22),
      ),
      about: { projectId: "me/puckapi" },
    };
    const [row] = composeTable({ ...base, exchanges: [opened, asked] }).rows;
    expect(row?.needsYou).toBe(true);
    expect(row?.next.question?.onYes).toEqual({
      kind: "reply",
      exchangeId: "q-tasha",
    });
  });

  it("starts a project as private, with sending it as the next thing", () => {
    const [row] = composeTable(base).rows;
    expect(row).toMatchObject({
      name: "puckapi",
      domain: "puckapi.dev",
      picture: null,
      sharing: { level: "private", word: "Private", tone: "quiet" },
      opensTotal: 0,
      people: [],
      openers: [],
      fits: [],
      next: { text: "Send it to someone" },
      needsYou: false,
    });
    expect(row?.opens).toHaveLength(12);
    expect(row?.opensDaily).toHaveLength(84);
  });

  it("shows a project as the picture its own page offers, through our origin", () => {
    const [row] = composeTable({
      ...base,
      state: state([project({ pictureUrl: "https://puckapi.dev/og.png" })]),
    }).rows;
    expect(row?.picture).toBe("/api/project-import/picture?repo=me%2Fpuckapi");
  });

  it("reads how far a project is let out, and who is on it", () => {
    const table = composeTable({
      ...base,
      state: {
        ...state([project({ people: ["me", "tasha-o"] })]),
        choices: {
          "me/puckapi": { show: true, sharing: "team", team: ["Jamal Reed"] },
        },
      },
    });
    expect(table.rows[0]?.sharing).toEqual({
      level: "team",
      word: "Team",
      tone: "ink",
      team: [
        {
          name: "tasha-o",
          initials: "T",
          photo: "https://avatars.githubusercontent.com/tasha-o?s=112",
        },
        { name: "Jamal Reed", initials: "JR", photo: null },
      ],
      named: ["Jamal Reed"],
    });
    expect(table.you.photo).toBe(
      "https://avatars.githubusercontent.com/me?s=112",
    );
  });

  it("keeps the link anyone can open out of the faces, but counts its opens", () => {
    const anyone = recordOpen(share(ANYONE, 20), at(23));
    const [row] = composeTable({ ...base, exchanges: [anyone] }).rows;
    expect(row?.linkShareId).toBe(`share-${ANYONE}`);
    expect(row?.people).toEqual([]);
    expect(row?.opensTotal).toBe(1);
    expect(composeTable({ ...base, exchanges: [anyone] }).people).toEqual([]);
  });

  it("says who it was sent to, counts their opens by week, and shows a new open as news", () => {
    const tasha = recordOpen(
      recordOpen(share("Tasha Okafor", 10), at(12)),
      at(23),
    );
    const table = composeTable({
      ...base,
      exchanges: [tasha, share("Mika Laine", 20)],
    });
    const [row] = table.rows;
    expect(row?.openers).toEqual([
      {
        person: { name: "Tasha Okafor", initials: "TO", photo: null },
        opens: 2,
        last: "mon",
        fresh: false,
      },
    ]);
    expect(row?.opensDaily.at(-2)).toBe(1);
    expect(row?.week.map((day) => [day.day, day.label])).toEqual([
      ["wed 18", ""],
      ["thu 19", ""],
      ["fri 20", "sent"],
      ["sat 21", ""],
      ["sun 22", ""],
      ["mon 23", "opened"],
      ["tue 24", ""],
    ]);
    expect(row?.opensTotal).toBe(2);
    expect(row?.opens.at(-1)).toBe(1);
    expect(row?.opens.at(-2)).toBe(1);
    expect(row?.people.map((person) => person.initials)).toEqual(["TO", "ML"]);
    // An open is news to read, not a question: nothing is asked for it.
    expect(row?.needsYou).toBe(false);
    expect(row?.next).toMatchObject({
      text: "Tasha Okafor opened puckapi 2 times.",
      news: true,
    });
    expect(row?.unseen).toEqual(["share-Tasha Okafor"]);
    expect(row?.waiting.map((person) => person.name)).toEqual(["Mika Laine"]);
    expect(table.people[0]?.unseen).toEqual(["share-Tasha Okafor"]);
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
    const roles = [role("API Engineer"), role("Platform Engineer")];
    // A private project is out of every call.
    expect(composeTable({ ...base, roles }).rows[0]?.fits).toEqual([]);
    const requirement = {
      skill: "apis",
      label: "APIs",
      requirement: "required" as const,
      postingQuote: "Build APIs",
    };
    const table = composeTable({
      ...base,
      state: {
        ...state([project({})]),
        choices: { "me/puckapi": { show: true, sharing: "link" } },
      },
      roles,
      skillMatches: [
        {
          jobId: "j2",
          jobTitle: "Platform Engineer",
          employer: "Moog",
          location: "East Aurora",
          kind: "Full-time",
          path: "/jobs/platform-engineer",
          applicationUrl: null,
          checkedAt: null,
          skills: [
            {
              ...requirement,
              work: {
                line: "Shipped the stats API",
                entryId: "e1",
                projectId: "p1",
                occurredAt: "2026-11-01T00:00:00.000Z",
              },
              vouched: false,
            },
          ],
          credentials: [],
          notShownYet: [requirement, requirement],
        },
      ],
    });
    // The role with a stated score leads; the other has none to show.
    expect(table.rows[0]?.fits).toEqual([
      {
        id: "/jobs/platform-engineer",
        name: "Platform Engineer",
        from: "Moog",
        score: { met: 1, of: 3 },
        href: "/jobs/platform-engineer",
      },
      {
        id: "/jobs/api-engineer",
        name: "API Engineer",
        from: "Moog",
        score: null,
        href: "/jobs/api-engineer",
      },
    ]);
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

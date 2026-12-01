import { describe, expect, it } from "vitest";
import type { Handoff } from "@buffalo/schema";

import {
  ANYONE,
  broughtWords,
  composeTable,
  type TableInput,
} from "./tableModel";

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
  it("shows each project once: a tied entry by its Project's name, an untied Project as its own row", () => {
    const own = [
      {
        id: "p1",
        title: "PuckAPI",
        description: "Shot maps for the rink.",
        privacy: "public" as const,
        liveUrl: null,
        lastActiveAt: null,
        coOwners: 0,
      },
      {
        id: "p2",
        title: "Course Planner",
        description: "",
        privacy: "link" as const,
        liveUrl: "https://courseplanner.example.com",
        lastActiveAt: null,
        coOwners: 0,
      },
    ];
    const table = composeTable({
      ...base,
      state: { ...base.state!, workProjectIds: { "me/puckapi": "p1" } },
      own,
    });
    const rows = table.rows.map((row) => [row.id, row.name, row.line]);
    expect(rows).toEqual([
      ["me/puckapi", "PuckAPI", "Shot maps for the rink."],
      ["work/p2", "Course Planner", null],
    ]);
    expect(table.rows[1]?.sharing.word).toBe("Link only");
    expect(table.readout[0]?.text).toBe("2 projects");
  });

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
      // Nothing needs doing yet, so Next says nothing.
      next: { text: "" },
    });
  });

  it("shows the owner's own name and line for a page that hid behind a wall", () => {
    const walled = project({
      fullName: "link/etsy.com-shop-buffaloprint",
      name: "etsy.com/shop/BuffaloPrint",
      owner: "link",
      liveUrl: "https://etsy.com/shop/BuffaloPrint",
      description: null,
      commits30d: 0,
      people: [],
    });
    const table = composeTable({
      ...base,
      state: {
        ...state([]),
        linked: [walled],
        choices: {
          "link/etsy.com-shop-buffaloprint": {
            show: true,
            title: "Buffalo Print Co.",
            description: "Shirts and totes, printed on the West Side",
          },
        },
      },
    });
    expect(table.rows[0]).toMatchObject({
      name: "Buffalo Print Co.",
      line: "Shirts and totes, printed on the West Side",
      named: true,
      linked: true,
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
      kind: "event",
      // Nothing was chosen, so it asks and never says "Not going".
      state: { word: "Going?", tone: "quiet" },
      image: "/events/e1.jpg",
      bring: { event: "Build Night", host: "469 Franklin" },
      going: undefined,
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
      going: { exchangeId: "going", projectId: "me/puckapi" },
      // The same event can be changed from the lane.
      bring: { event: "Build Night", host: "469 Franklin" },
    });
    // The board's line is about the projects: events stay on /events.
    const readout = composeTable({ ...base, events: [event] }).readout;
    expect(readout.map((item) => item.text)).toEqual([
      // No opens yet says nothing, so it takes no place on the line.
      "1 project",
    ]);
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

  it("starts a project as private, with nothing asked of it next", () => {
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
      next: { text: "" },
      needsYou: false,
    });
    expect(row?.opens).toHaveLength(12);
    expect(row?.opensDaily).toHaveLength(84);
  });

  it("puts the owner's commits on the day they happened, ending today", () => {
    const read = composeTable({ ...base, state: state([project()]) }).rows[0];
    expect(read?.commitsDaily.at(-1)).toBe(2);
    expect(read?.commitsDaily).toHaveLength(14);

    // Two days after the last read, the count has moved back two days and
    // nothing is claimed for the days nobody read.
    const later = composeTable({
      ...base,
      state: state([project()]),
      nowMs: NOW + 2 * 86_400_000,
    }).rows[0];
    expect(later?.commitsDaily.slice(-3)).toEqual([2, 0, 0]);
    expect(later?.commitsDaily).toHaveLength(14);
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

  it("tells a face which share is theirs, and whether its link still opens", () => {
    const opened = recordOpen(share("Tasha Okafor", 10), at(23));
    const open = composeTable({ ...base, exchanges: [opened] }).rows[0];
    expect(open?.openedOn[0]).toMatchObject({
      personId: "tasha-okafor",
      exchangeId: opened.id,
      live: true,
    });
    const taken = applyMove(opened, { did: "withdrawn" }, "owner", at(24));
    const closed = composeTable({ ...base, exchanges: [taken] }).rows[0];
    expect(closed?.openedOn[0]).toMatchObject({
      exchangeId: opened.id,
      live: false,
    });
    expect(closed?.openers[0]).toMatchObject({ live: false });
  });

  it("keeps the link anyone can open out of the faces, but counts its opens", () => {
    const anyone = recordOpen(share(ANYONE, 20), at(23));
    const [row] = composeTable({ ...base, exchanges: [anyone] }).rows;
    expect(row?.linkShareId).toBe(`share-${ANYONE}`);
    expect(row?.people).toEqual([]);
    expect(row?.opensTotal).toBe(1);
    expect(composeTable({ ...base, exchanges: [anyone] }).people).toEqual([]);
  });

  it("never marks a copied link as sent, and keeps its own sharing word", () => {
    const copied = share(ANYONE, 23);
    const [row] = composeTable({ ...base, exchanges: [copied] }).rows;
    expect(row?.week.every((day) => !day.label)).toBe(true);
    const sentTo = composeTable({
      ...base,
      exchanges: [share("Tasha Okafor", 23)],
    }).rows[0];
    expect(sentTo?.week.some((day) => day.label.includes("sent"))).toBe(true);
  });

  it("keeps an application out of the sharing word", () => {
    const application = openExchange(
      {
        kind: "application",
        subject: "API Engineer",
        with: { kind: "organization", name: "Moog" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "app1",
      at(20),
    );
    const [row] = composeTable({ ...base, exchanges: [application] }).rows;
    expect(row?.applied).toBe(1);
    expect(row?.sharing.word).not.toMatch(/applied/i);
    expect(row?.sharing.word).toBe("Private");
  });

  it("words what a project was brought to by kind, never as the sharing word", () => {
    const going = openExchange(
      {
        kind: "application",
        subject: "Build Night",
        with: { kind: "organization", name: "469 Franklin" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "going",
      at(20),
    );
    const applied = openExchange(
      {
        kind: "application",
        subject: "API Engineer",
        with: { kind: "organization", name: "Moog" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "applied",
      at(21),
    );
    const event = {
      id: "e1",
      name: "Build Night",
      host: "469 Franklin",
      date: "2026-11-25",
      href: "/events/e1",
      image: null,
    };
    const rowOf = (exchanges: typeof base.exchanges) =>
      composeTable({ ...base, events: [event], exchanges }).rows[0];
    expect(broughtWords(rowOf([going]) ?? { applied: 0, going: 0 })).toBe(
      "At 1 event",
    );
    expect(rowOf([going])?.applied).toBe(0);
    expect(broughtWords(rowOf([applied]) ?? { applied: 0, going: 0 })).toBe(
      "Applied to 1",
    );
    expect(
      broughtWords(rowOf([going, applied]) ?? { applied: 0, going: 0 }),
    ).toBe("Applied to 1 · at 1 event");
    expect(broughtWords({ applied: 2, going: 0 })).toBe("Applied to 2");
    expect(broughtWords({ applied: 0, going: 0 })).toBeNull();
    expect(rowOf([going, applied])?.sharing.word).toBe("Private");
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
        last: "Mon",
        fresh: false,
        at: expect.any(String),
        times: ["2026-11-12T15:00:00.000Z", "2026-11-23T15:00:00.000Z"],
        exchangeId: expect.any(String),
        live: true,
      },
    ]);
    expect(row?.openedOn).toEqual([
      {
        person: { name: "Tasha Okafor", initials: "TO", photo: null },
        back: 1,
        at: expect.any(String),
        personId: "tasha-okafor",
        exchangeId: expect.any(String),
        live: true,
      },
    ]);
    expect(row?.opensDaily.at(-2)).toBe(1);
    expect(row?.week.map((day) => [day.day, day.label])).toEqual([
      ["Wed 18", ""],
      ["Thu 19", ""],
      ["Fri 20", "sent"],
      ["Sat 21", ""],
      ["Sun 22", ""],
      ["Mon 23", "opened"],
      ["Tue 24", ""],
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
      ["Other conversations", true],
      ["puckapi", false],
    ]);
  });

  it("puts a role on the project its Work Project is tied to, whatever either is called", () => {
    const role = {
      projectId: "p1",
      // The Project's own title is not the repository's name.
      projectTitle: "Hockey numbers",
      jobTitle: "API Engineer",
      employer: "Moog",
      location: "East Aurora",
      kind: "Full-time",
      path: "/jobs/api-engineer",
      because: ["api"],
    };
    const shown = {
      ...state([project({})]),
      choices: { "me/puckapi": { show: true, sharing: "public" as const } },
      workProjectIds: { "me/puckapi": "p1" },
    };
    const fits = (roles: (typeof role)[]) =>
      composeTable({ ...base, state: shown, roles }).rows[0]?.fits.map(
        (fit) => fit.name,
      );
    expect(fits([role])).toEqual(["API Engineer"]);
    // Another Work Project is not this row, even when it shares the row's name.
    expect(
      fits([{ ...role, projectId: "p2", projectTitle: "puckapi" }]),
    ).toEqual([]);
    // And a project nothing is tied to is not placed by its name.
    expect(
      composeTable({
        ...base,
        state: { ...shown, workProjectIds: {} },
        roles: [{ ...role, projectTitle: "puckapi" }],
      }).rows[0]?.fits,
    ).toEqual([]);
  });

  it("puts what was shared about a Work Project on the row it is tied to", () => {
    const shared = {
      ...share("Tasha Okafor", 20),
      about: { projectId: "p1" },
    };
    const tied = composeTable({
      ...base,
      state: {
        ...state([project({})]),
        workProjectIds: { "me/puckapi": "p1" },
      },
      exchanges: [shared],
    });
    expect(tied.rows.map((row) => row.name)).toEqual(["puckapi"]);
    expect(tied.rows[0]?.opensTotal).toBe(0);
    expect(tied.rows[0]?.people.map((person) => person.name)).toContain(
      "Tasha Okafor",
    );
    // One written before the two were tied still names its entry.
    expect(
      composeTable({
        ...base,
        exchanges: [share("Tasha Okafor", 20)],
      }).rows.map((row) => row.name),
    ).toEqual(["puckapi"]);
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
        workProjectIds: { "me/puckapi": "p1" },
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
      state: { ...base.state!, workProjectIds: { "me/puckapi": "p1" } },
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
    expect(table.calls.find((call) => call.kind === "job")?.state).toEqual({
      word: "Heard back",
      tone: "good",
    });
    // Someone learning a skill sees the ways in before roles.
    expect(table.calls.map((call) => call.kind)).toEqual(["rule", "job"]);
    expect(table.calls[0]).toMatchObject({
      id: "suny-erie-free",
      kind: "rule",
      state: { word: "Ready", tone: "good" },
      external: true,
    });
    expect(table.askWants).toBe(false);
  });
});

describe("papers on a door", () => {
  const clients = {
    wants: ["clients"],
    terms: {},
    saidAt: at(20).toISOString(),
  } as const;
  const doors = (papers: TableInput["papers"]) =>
    composeTable({ ...base, wants: clients, papers }).calls.filter(
      (call) => call.door,
    );
  const ub = (papers: TableInput["papers"]) =>
    doors(papers).find((call) => call.id === "ub-quote");

  it("lists what a door asks for and what is still missing, in the door's own words", () => {
    const call = ub(NO_PAPERS);
    expect(call?.door?.lead).toEqual({
      word: "Needs a state vendor ID, a tax form and an insurance certificate",
      tone: "quiet",
    });
    expect(call?.state).toEqual({ word: "Needs 3", tone: "quiet" });
    expect(call?.door?.papers.map(({ name, word }) => [name, word])).toEqual([
      ["State vendor ID", "Not yet"],
      ["Tax form", "Not yet"],
      ["Insurance certificate", "Not yet"],
    ]);
  });

  it("holds a paper once for every door that asks for it, and opens the door when all are held", () => {
    const held = {
      papers: ["vendorId", "taxForm", "insurance"].map((kind) => ({
        kind: kind as "vendorId",
        saidAt: at(21).toISOString(),
      })),
    };
    const open = doors(held).filter((call) =>
      ["ub-quote", "nys-discretionary"].includes(call.id),
    );
    expect(open.map((call) => call.id)).toEqual([
      "ub-quote",
      "nys-discretionary",
    ]);
    for (const call of open) {
      expect(call.state).toEqual({ word: "Ready", tone: "good" });
      expect(call.score).toEqual({ met: 3, of: 3 });
      expect(call.door?.lead).toEqual({ word: "Ready", tone: "good" });
    }
    // One paper, held once, changes every door that asks for it.
    const asking = doors({ papers: [held.papers[1]!] }).filter((call) =>
      call.door?.papers.some((paper) => paper.kind === "taxForm"),
    );
    expect(asking.length).toBeGreaterThan(1);
    for (const call of asking) {
      expect(
        call.door?.papers.find((paper) => paper.kind === "taxForm"),
      ).toMatchObject({ word: "Held", tone: "good", held: true });
    }
  });

  it("says a paper ran out, and counts it as missing", () => {
    const ran = ub({
      papers: [
        {
          kind: "insurance",
          saidAt: at(1).toISOString(),
          goodUntil: "2026-11-23",
        },
      ],
    });
    expect(
      ran?.door?.papers.find((paper) => paper.kind === "insurance"),
    ).toMatchObject({
      word: "Ran out Nov 23",
      tone: "bad",
      held: false,
      said: true,
      goodUntil: "2026-11-23",
    });
    expect(ran?.state.word).toBe("Needs 3");
    // Good through its last day.
    const today = ub({
      papers: [
        {
          kind: "insurance",
          saidAt: at(1).toISOString(),
          goodUntil: "2026-11-24",
        },
      ],
    });
    expect(
      today?.door?.papers.find((paper) => paper.kind === "insurance")?.word,
    ).toBe("Held");
  });
});

describe("agreements between you and a person", () => {
  const agreement = (moves: ("signed" | "delivered" | "paid")[]) => {
    const opened = openExchange(
      {
        kind: "agreement",
        subject: "Rebuild the booking page",
        with: { kind: "person", name: "Dana Reyes" },
        terms: {
          work: "Rebuild the booking page",
          amountCents: 150_050,
          payWithinDays: 30,
          services: [
            { what: "Booking page", valueCents: 120_050 },
            { what: "Two training sessions", valueCents: 30_000 },
          ],
        },
        sent: true,
      },
      "ag1",
      at(10),
    );
    return moves.reduce(
      (exchange, did, index) =>
        applyMove(
          exchange,
          { did },
          did === "signed" || did === "paid" ? "link" : "owner",
          at(11 + index),
        ),
      opened,
    );
  };
  const line = (moves: Parameters<typeof agreement>[0], nowMs = NOW) =>
    composeTable({ ...base, exchanges: [agreement(moves)], nowMs }).people[0]
      ?.lines[0];

  it("waits on their signature, with the link to hand them again", () => {
    expect(line([])).toMatchObject({
      lead: "Rebuild the booking page",
      state: { word: "Not signed", tone: "waiting" },
      detail: "Agreement · $1,500.50 · sent Nov 10",
      linkFor: "ag1",
    });
  });

  it("asks you to mark it delivered once they sign", () => {
    const signed = line(["signed"]);
    expect(signed).toMatchObject({
      state: { word: "Signed", tone: "yours" },
      detail: "Agreement · $1,500.50 · signed Nov 11",
    });
    expect(signed?.question).toMatchObject({
      yes: "It’s delivered",
      onYes: { kind: "move", exchangeId: "ag1", did: "delivered" },
    });
  });

  it("gives the payment date after delivery and lets you mark it paid before it is late", () => {
    const delivered = line(["signed", "delivered"], Date.parse("2026-11-20Z"));
    expect(delivered).toMatchObject({
      state: { word: "Delivered", tone: "waiting" },
      detail: "Agreement · $1,500.50 · due Dec 12",
    });
    expect(delivered?.question).toMatchObject({
      question: "Has Dana Reyes paid $1,500.50?",
      yes: "Mark paid",
      onYes: { kind: "move", exchangeId: "ag1", did: "paid" },
    });
  });

  it("says Late. once the date has passed, and still lets you mark it paid", () => {
    const late = line(["signed", "delivered"], Date.parse("2027-01-02Z"));
    expect(late).toMatchObject({
      state: { word: "Late.", tone: "bad" },
      detail: "Agreement · $1,500.50 · was due Dec 12",
    });
    expect(late?.question?.yes).toBe("It’s paid");
  });

  it("ends at paid with nothing more to do", () => {
    const paid = line(["signed", "delivered", "paid"]);
    expect(paid).toMatchObject({
      state: { word: "Paid", tone: "good" },
      detail: "Agreement · $1,500.50 · paid Nov 13",
    });
    // They paid from their link, so it is news until you have seen it.
    expect(paid?.question?.onYes).toEqual({ kind: "seen", exchangeId: "ag1" });
    expect(paid?.linkFor).toBeUndefined();
  });
});

describe("the team's projects on your table", () => {
  it("adds what teammates share, marked as theirs, with their results and no moves of yours", () => {
    const model = composeTable({
      ...base,
      state: state([project({ fullName: "me/mine", name: "mine" })]),
      team: {
        id: "t",
        name: "Jacob's team",
        mates: [
          {
            uid: "tasha",
            name: "Tasha Okafor",
            login: "tokafor",
            projects: [project({ fullName: "tokafor/erie", name: "erie" })],
            checks: [
              {
                repo: "tokafor/erie",
                analysis: "search",
                label: "Search",
                verdict: "81",
                tone: "yes",
                measure: { value: 81, unit: "", better: "higher", max: 100 },
                detail: "",
                source: "",
                simulated: false,
                runAt: new Date(NOW).toISOString(),
                runBy: "seo skill",
                history: [],
              },
            ],
            handoffs: [],
            levels: new Map([["tokafor/erie", "team"]]),
          },
        ],
      },
    });
    expect(model.results.map((column) => column.label)).toEqual(["Search"]);
    const theirs = model.rows.find((row) => row.name === "erie");
    expect(theirs?.owner?.name).toBe("Tasha Okafor");
    expect(theirs?.projectId).toBeUndefined();
    expect(theirs?.sharing.word).toBe("Team");
    expect(theirs?.results[0]).toMatchObject({
      value: "81",
      state: "measured",
    });
    const mine = model.rows.find((row) => row.name === "mine");
    expect(mine?.owner).toBeNull();
    expect(mine?.results[0]).toMatchObject({ state: "none", value: "" });
  });
});

describe("what your assistant is doing on a project", () => {
  const handoff = (over: Partial<Handoff>): Handoff => ({
    id: "h",
    repo: "me/mine",
    kind: "fix",
    title: "Fix mine",
    brief: "",
    status: "queued",
    createdAt: new Date(NOW - 3_600_000).toISOString(),
    ...over,
  });
  const rowWith = (handoffs: Handoff[]) =>
    composeTable({
      ...base,
      state: state([project({ fullName: "me/mine", name: "mine" })]),
      handoffs,
    }).rows.find((row) => row.name === "mine");

  it("shows queued and claimed work, a recent failure, and nothing once it's done or old", () => {
    expect(rowWith([handoff({})])?.work).toEqual({
      state: "queued",
      title: "Fix mine",
      by: null,
      agent: "Your assistant",
      asked: "Fix mine",
      at: new Date(NOW - 3_600_000).toISOString(),
      kind: "fix",
      analysis: undefined,
      error: null,
      url: null,
      steps: [
        {
          id: "asked",
          at: new Date(NOW - 3_600_000).toISOString(),
          text: "Asked: Fix mine",
        },
      ],
    });
    expect(
      rowWith([handoff({ status: "claimed", claimedBy: "claude-code" })])?.work,
    ).toMatchObject({
      state: "claimed",
      by: "claude-code",
    });
    expect(
      rowWith([
        handoff({
          status: "failed",
          result: {
            summary: "Tests fail",
            finishedAt: new Date(NOW - 3_600_000).toISOString(),
          },
        }),
      ])?.work,
    ).toMatchObject({
      state: "failed",
      title: "Tests fail",
      asked: "Fix mine",
      error: "Tests fail",
    });
    expect(
      rowWith([
        handoff({
          status: "failed",
          result: {
            summary: "Old",
            finishedAt: new Date(NOW - 5 * 86_400_000).toISOString(),
          },
        }),
      ])?.work,
    ).toBeNull();
    expect(rowWith([handoff({ status: "done" })])?.work).toBeNull();
  });

  it("carries what a track's panel shows: what was asked, since when, and what stopped it", () => {
    const claimedAt = new Date(NOW - 600_000).toISOString();
    expect(
      rowWith([
        handoff({
          status: "claimed",
          claimedBy: "cli:laptop",
          claimedAt,
          kind: "check",
          analysis: "speed",
        }),
      ])?.work,
    ).toMatchObject({
      asked: "Fix mine",
      at: claimedAt,
      kind: "check",
      analysis: "speed",
      error: null,
    });
    const finishedAt = new Date(NOW - 1_800_000).toISOString();
    expect(
      rowWith([
        handoff({
          status: "failed",
          result: { summary: "Tests fail", finishedAt },
        }),
      ])?.work,
    ).toMatchObject({ at: finishedAt, error: "Tests fail" });
    // Nothing is drawn from a record that holds nothing: a queued step has no error.
    expect(rowWith([handoff({})])?.work?.error).toBeNull();
  });
  it("tells the trail from the record: asked, picked up, finished with its link", () => {
    const finishedAt = new Date(NOW - 1_800_000).toISOString();
    const claimedAt = new Date(NOW - 3_000_000).toISOString();
    const work = rowWith([
      handoff({
        status: "done",
        claimedBy: "cli:laptop",
        claimedAt,
        result: {
          summary: "Fixed the build",
          url: "https://github.com/me/mine/pull/3",
          finishedAt,
        },
      }),
    ])?.work;
    expect(work).toMatchObject({
      state: "done",
      agent: "laptop",
      url: "https://github.com/me/mine/pull/3",
    });
    expect(work?.steps.map((step) => [step.id, step.text])).toEqual([
      ["asked", "Asked: Fix mine"],
      ["claimed", "laptop picked it up"],
      ["done", "Fixed the build"],
    ]);
  });

  it("says what is in the way in plain words on the row", () => {
    expect(rowWith([handoff({})])?.next).toMatchObject({
      text: "Queued for your assistant: fix mine",
      tone: "waiting",
    });
    expect(
      rowWith([handoff({ status: "claimed", claimedBy: "cli:laptop" })])?.next
        .text,
    ).toBe("laptop is on it: fix mine");
    // An acronym keeps its capitals.
    expect(rowWith([handoff({ title: "SEO check" })])?.next.text).toBe(
      "Queued for your assistant: SEO check",
    );
  });
});

describe("what both sides kept", () => {
  const credit = {
    id: "e1",
    role: "requester",
    label: "Built for",
    partyLabel: "Asked for",
    party: { kind: "organization", id: "hub", name: "The Hub", path: null },
    projectTitle: "Mural wall",
    projectPath: null,
    creditedAt: "2026-11-20T15:00:00.000Z",
  } as const;

  it("puts a credit on the person's record, with the other side standing behind it", () => {
    const line = composeTable({
      ...base,
      credits: { onProjects: [credit], asParty: [] },
    }).record.find((entry) => entry.id === "credit:e1:project");
    expect(line?.lead).toBe("Built for The Hub.");
    expect(line?.detail).toContain("The Hub");
  });
});

describe("a project the person co-owns", () => {
  it("is a row of someone else's project that carries its Work Project", () => {
    const row = composeTable({
      ...base,
      coOwned: [
        {
          ownerId: "maya",
          ownerName: "Maya Chen",
          projectId: "mural",
          title: "Mural wall",
          description: "",
          privacy: "public",
          liveUrl: null,
        },
      ],
    }).rows.find((entry) => entry.workProjectId === "mural");
    expect(row).toMatchObject({
      name: "Mural wall",
      coOwnerOf: "maya",
      owner: { name: "Maya Chen" },
      sharing: { level: "public" },
    });
  });
});

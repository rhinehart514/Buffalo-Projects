// @vitest-environment node

import {
  cardsSummary,
  hereOf,
  goalsSummary,
  nowAnswer,
  personSummary,
  type Json,
} from "buffalo-projects-mcp/servers";
import { describe, expect, it } from "vitest";

import { nextStageOf } from "@/projectRecord/nextStage";

const SITE = "https://buffaloprojects.com";

const portfolio = {
  projects: [
    { project: { id: "p1", name: "Koda" }, state: { activity: [0, 3, 1] } },
    { project: { id: "p2", name: "Lathe" }, state: { activity: [0, 0, 0] } },
  ],
};

const AT = new Date("2026-12-17T12:00:00.000Z");

describe("buffalo.now", () => {
  it("reads the goals in play from the record, dated ones first, and keeps facts apart", () => {
    const answer = nowAnswer({
      site: SITE,
      at: AT,
      portfolio,
      handoffs: {
        waiting: [
          {
            projectId: "p2",
            ask: "Review the pricing page",
            next: 'buffalo.handoff { handoffId: "h1" }',
            closesWhen: "a deploy or release read from lathe.example",
          },
        ],
        forYourPerson: [
          { projectId: "p1", ask: "Approve the share link", link: "/h/2" },
        ],
        asked: [{ projectId: "p1", ask: "Record the demo" }],
      },
      week: null,
      focus: {
        id: "p1",
        record: {
          sources: [],
          state: {
            nextStage: {
              to: "live",
              items: [
                {
                  label: "A site or package linked",
                  done: false,
                  kinds: ["site", "package"],
                },
                {
                  label: "The site passes a real check, or a deploy is read",
                  done: false,
                },
              ],
            },
          },
          measures: { health: { funding: { meets: 2, unknown: 5 } } },
        },
        funding: {
          programs: [
            {
              id: "applied",
              name: "Applied Already",
              deadline: "2026-12-20",
              fit: "open",
              status: "deadline",
              submitted: true,
            },
            {
              id: "depends",
              name: "Depends On Facts",
              deadline: "2026-12-22",
              status: "deadline",
              fit: "unknown",
            },
            {
              id: "launch-ny-seed",
              name: "Launch NY Seed",
              deadline: "2027-01-15",
              status: "deadline",
              fit: "open",
              sourceUrl: "https://example.org/seed",
            },
            { id: "rolling", name: "Rolling", deadline: null, fit: "open" },
          ],
        },
      },
    });
    expect(
      answer.goals.map((goal) => [goal.from, goal.turn, goal.goal]),
    ).toEqual([
      ["program", "your-person", "Apply to Launch NY Seed"],
      ["handoff", "yours", "Review the pricing page"],
      ["handoff", "your-person", "Approve the share link"],
      ["stage", "a-source", "Reach the Live Stage"],
      ["handoff", "someone-else", "Record the demo"],
    ]);
    // A program is a goal only when its facts meet the rules and nobody applied.
    expect(answer.goals[0]).toMatchObject({
      by: "2027-01-15",
      project: "Koda",
      call: 'buffalo.funding { projectId: "p1", programId: "launch-ny-seed" }',
      link: "https://example.org/seed",
    });
    expect(answer.goals[1]).toMatchObject({
      project: "Lathe",
      call: 'buffalo.handoff { handoffId: "h1" }',
      closes: "a deploy or release read from lathe.example",
    });
    // The next Stage carries what is left and the call that links a source.
    expect(answer.goals[3]).toMatchObject({
      left: [
        "A site or package linked",
        "The site passes a real check, or a deploy is read",
      ],
      call: 'buffalo.attach { projectId: "p1", kind: "site", ref: <its address> }',
    });
    // Proof doesn't wait for the nightly read: attaching again reads it now.
    expect(answer.goals[3]?.closes).toMatch(/attach the same source again/u);
    // Someone else's move carries no call for this agent.
    expect(answer.goals[4]?.call).toBeNull();
    // A program whose rules wait on facts is a fact, not a goal.
    expect(answer.now.map((item) => item.kind)).toEqual(["open", "open"]);
    expect(answer.now[1]?.what).toBe(
      "Depends On Facts closes 2026-12-22; whether its stated rules admit this project waits on company facts nobody has answered",
    );
    expect(answer.project).toEqual({ id: "p1", name: "Koda" });
    expect(answer.projects).toBe(2);
    expect(answer.week).toBeNull();
    expect(answer.next).toContain('buffalo.project { projectId: "p1" }');
    const text = goalsSummary(answer.goals, answer.done);
    expect(text.split("\n")[1]).toBe(
      '1. Apply to Launch NY Seed (Koda) · by 2027-01-15 · your person\'s move · left: A draft from its packet; A person reviews it and sends it to the program · closes on: A submission recorded with its receipt: buffalo.record kind submission · give them https://example.org/seed: buffalo.funding { projectId: "p1", programId: "launch-ny-seed" }',
    );
    expect(text).not.toMatch(/\b(should|try|consider|you need)\b/iu);
  });

  it("lets an Idea show its work anywhere it is, not only in a repo", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: null,
      week: null,
      focus: {
        id: "p1",
        record: {
          state: {
            nextStage: nextStageOf({ status: "active" }, "idea", []),
          },
        },
      },
    });
    expect(answer.goals[0]?.left[0]).toContain("site, shop, channel or repo");
    expect(answer.goals[0]?.call).toBe(
      'buffalo.attach { projectId: "p1", kind: <"repo" for a repository, "site" for any other address>, ref: <its address> }',
    );
    // Once a shop is linked, the read is what is left, not another source.
    const linked = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: null,
      week: null,
      focus: {
        id: "p1",
        record: {
          state: {
            nextStage: nextStageOf({ status: "active" }, "idea", [
              { kind: "store" },
            ]),
          },
        },
      },
    });
    expect(linked.goals[0]).toMatchObject({
      left: ["Read from it: a product listed"],
      call: 'buffalo.project { projectId: "p1" }',
    });
  });

  describe("what a project's people added to it", () => {
    const item = (
      kind: "event" | "job" | "funding",
      slug: string,
      date: string | null,
      state = "open",
    ) => ({
      path: `/${kind === "funding" ? kind : `${kind}s`}/${slug}`,
      kind,
      title: `The ${slug}`,
      organization: "A host",
      date,
      detail: null,
      addedAt: "2026-12-10T00:00:00.000Z",
      state,
    });
    const program = (
      id: string,
      deadline: string,
      fit = "open",
      more = {},
    ) => ({
      id,
      name: `The ${id}`,
      deadline,
      status: "deadline",
      fit,
      sourceUrl: `https://example.org/${id}`,
      ...more,
    });
    const answerFor = (
      added: Json[],
      programs: Json[] = [],
      handoffs: Json | null = null,
    ) =>
      nowAnswer({
        site: SITE,
        at: AT,
        portfolio,
        handoffs,
        week: null,
        focus: {
          id: "p1",
          record: { added },
          funding: { programs },
        },
      });

    it("comes before a sooner program nobody chose, each with its own date and link", () => {
      const answer = answerFor(
        [
          item("funding", "seed", "2027-01-20"),
          item("event", "build-night", "2026-12-29"),
          item("event", "over", "2026-12-16"),
        ],
        [program("other", "2026-12-18"), program("seed", "2027-01-20")],
      );
      expect(
        answer.goals.map((goal) => [goal.from, goal.kind, goal.by, goal.link]),
      ).toEqual([
        ["added", "event", "2026-12-29", `${SITE}/events/build-night`],
        ["added", "funding", "2027-01-20", `${SITE}/funding/seed`],
        ["program", undefined, "2026-12-18", "https://example.org/other"],
      ]);
      expect(answer.goals[1]?.call).toBe(
        'buffalo.funding { projectId: "p1", programId: "seed" }',
      );
      const text = goalsSummary(answer.goals, answer.done);
      expect(text).toContain(
        "1. Event added to it: The build-night, A host (Koda) · on 2026-12-29",
      );
      expect(text).toContain("· closes 2027-01-20 ·");
      expect(text).not.toMatch(/\b(recommend|should|for you)/iu);
    });

    it("counts what has no date, and never says one we no longer list has closed", () => {
      const answer = answerFor([
        item("event", "first", "2026-12-20"),
        item("event", "second", "2026-12-21"),
        item("job", "third", "2026-12-22"),
        item("event", "fourth", "2026-12-23"),
        item("job", "open-ended", null),
        item("event", "vanished", "2026-12-30", "gone"),
      ]);
      expect(answer.goals.map((goal) => goal.by)).toEqual([
        "2026-12-20",
        "2026-12-21",
        "2026-12-22",
      ]);
      expect(answer.now).toEqual([
        {
          kind: "added",
          what: "Also added to it: 1 later; 1 with no date; The vanished, not listed on Buffalo Projects now",
          call: 'buffalo.project { projectId: "p1" }',
        },
      ]);
    });

    it("drops one someone already applied to, and says when a date changed", () => {
      const answer = answerFor(
        [
          item("funding", "sent", "2027-01-05"),
          item("event", "shifted", "2027-01-06", "moved"),
        ],
        [program("sent", "2027-01-05", "open", { submitted: true })],
      );
      expect(answer.goals.map((goal) => goal.goal)).toEqual([
        "Event added to it: The shifted, A host, its date changed since",
      ]);
    });

    it("keeps the answer at seven goals and takes a program's place, never a handoff's", () => {
      const answer = answerFor(
        Array.from({ length: 40 }, (_, n) =>
          item("event", `e${n}`, "2026-12-20"),
        ),
        ["a", "b", "c", "d", "e"].map((id) => program(id, "2027-01-15")),
        { waiting: [{ ask: "Review the page" }, { ask: "Check the copy" }] },
      );
      expect(answer.goals.map((goal) => goal.from)).toEqual([
        "added",
        "added",
        "added",
        "program",
        "program",
        "handoff",
        "handoff",
      ]);
      expect(answer.next).toMatch(/^3 more goals are in play/u);
      expect(JSON.stringify(answer).length).toBeLessThan(6_000);
    });

    it("keeps every handoff ahead of things added for later", () => {
      const answer = answerFor(
        ["a", "b", "c"].map((id) => item("event", id, "2027-03-01")),
        [],
        { waiting: Array.from({ length: 7 }, (_, n) => ({ ask: `Do ${n}` })) },
      );
      expect(answer.goals.map((goal) => goal.goal)).toEqual(
        Array.from({ length: 7 }, (_, n) => `Do ${n}`),
      );
    });

    it("says when a program opens, and that one we can't check may still be on", () => {
      const answer = answerFor([
        { ...item("funding", "later", "2027-02-10"), opensAt: "2027-01-11" },
        item("event", "quiet", "2027-02-11", "unchecked"),
      ]);
      expect(answer.goals.map((goal) => goal.goal)).toEqual([
        "Funding added to it: The later, A host, applications open 2027-01-11",
        "Event added to it: The quiet, A host, we can't check it right now",
      ]);
    });

    it("never presents a program whose page we can't decide as one the project meets", () => {
      const answer = answerFor([], [program("grant", "2027-01-15", "check")]);
      expect(answer.goals).toEqual([]);
      expect(answer.now[0]?.what).toBe(
        "The grant closes 2027-01-15; we can't tell from its page whether it takes this project, so a person reads it first",
      );
    });
  });

  it("leaves a project on the back burner without a Stage goal", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: null,
      week: null,
      focus: {
        id: "p1",
        record: {
          state: { nextStage: { to: "live", items: [] } },
          measures: { backBurner: true },
        },
      },
    });
    expect(answer.goals).toEqual([]);
  });

  it("counts applications still waiting on an answer as one goal", () => {
    const application = (
      title: string,
      answer = "applied",
      mark: string | null = null,
      state = "open",
    ) => ({ title, employer: "Kaleida", answer, mark, posting: { state } });
    const answer = nowAnswer({
      site: SITE,
      portfolio: { projects: [] },
      handoffs: null,
      week: {
        since: null,
        searches: [],
        savedChanges: [],
        applications: [
          application("Nurse"),
          application("Tech"),
          application("Heard", "applied", "heard-back"),
          application("Gone", "applied", null, "closed"),
          application("Only opened", "opened"),
        ],
      },
      focus: null,
    });
    expect(answer.goals).toEqual([
      {
        from: "applications",
        goal: "Hear back on 2 applications",
        project: null,
        turn: "someone-else",
        left: ["Nurse at Kaleida", "Tech at Kaleida"],
        closes:
          "Your person marks each Heard back, or its listing comes down at its source",
        by: null,
        call: "buffalo.week",
        link: null,
      },
    ]);
  });

  it("says what got done in the last two weeks and whether a source showed it", () => {
    const line = (ask: string, closedAt: string, closedBy: string) => ({
      ask,
      projectName: "Koda",
      closedAt,
      closedBy,
      evidence:
        closedBy === "evidence"
          ? { title: "Deploy 41", url: "https://koda.example" }
          : null,
    });
    const answer = nowAnswer({
      site: SITE,
      at: AT,
      portfolio,
      handoffs: {
        delivered: [
          line("Old one", "2026-11-01T00:00:00.000Z", "person"),
          line("Ship pricing", "2026-12-16T00:00:00.000Z", "evidence"),
          line("Call the bank", "2026-12-15T00:00:00.000Z", "person"),
        ],
      },
      week: null,
      focus: null,
    });
    expect(answer.done.map((done) => [done.what, done.shown])).toEqual([
      ["Ship pricing", true],
      ["Call the bank", false],
    ]);
    expect(goalsSummary(answer.goals, answer.done)).toBe(
      [
        "No goal is in play: nothing is handed off, due or tracked yet.",
        "Done lately:",
        "- Ship pricing (Koda), 2026-12-16, shown by its source: Deploy 41",
        "- Call the bank (Koda), 2026-12-15, said done, not shown by a source",
      ].join("\n"),
    );
  });

  it("gives someone with no project a way in and what is open, never an empty answer", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio: { projects: [] },
      handoffs: null,
      week: { since: null, searches: [], savedChanges: [], applications: [] },
      focus: null,
    });
    expect(answer.goals).toEqual([]);
    expect(answer.now).toEqual([]);
    expect(answer.project).toBeNull();
    expect(answer.next).toMatch(/buffalo\.onboard/u);
    expect(answer.next).toMatch(/search_jobs and search_events/u);
    expect(answer.here).toBeNull();
  });

  it("counts a handoff a person asked of themselves as one goal", () => {
    const own = { id: "h1", projectId: "p1", ask: "Write the pricing page" };
    const answer = nowAnswer({
      site: SITE,
      portfolio: { projects: [] },
      handoffs: { waiting: [], forYourPerson: [own], asked: [own] },
      week: null,
      focus: null,
    });
    expect(answer.goals.map((goal) => goal.turn)).toEqual(["your-person"]);
  });

  it("says whether the repo an agent is in is theirs, and offers a new one once with its start", () => {
    const plan = (status: string, projectId: string | null = null) => ({
      candidates: [{ status, projectId }],
    });
    expect(hereOf("ana/kiln", plan("yours", "p1"))).toMatchObject({
      status: "yours",
      projectId: "p1",
      call: null,
    });
    const fresh = hereOf("https://github.com/Ana/Kiln.git", plan("new"));
    expect(fresh?.says).toContain("Ask your person once");
    expect(fresh?.call).toEqual({
      tool: "buffalo.start",
      arguments: {
        projects: [
          {
            clientId: "github:ana/kiln",
            name: "Kiln",
            repo: "https://github.com/Ana/Kiln.git",
          },
        ],
      },
    });
    expect(hereOf("ana/kiln", plan("taken"))?.says).toContain("stays private");
    expect(hereOf("ana/kiln", plan("invalid"))?.status).toBe("unread");
    // A plan that could not be read never fails the first call.
    expect(hereOf("ana/kiln", null)).toBeNull();
  });

  it("names the nights they're going to and what they asked to hear about, so an agent never offers them as new", () => {
    const night = (n: number) => ({
      event: `Build night ${n}`,
      date: `2026-12-2${n}`,
      host: "A host",
      venue: n === 1 ? "The Loft" : null,
      link: `${SITE}/events/e${n}`,
      bringing: n === 1 ? "Koda" : null,
    });
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: null,
      week: null,
      person: {
        profile: null,
        going: [1, 2, 3, 4, 5, 6].map(night),
        went: [],
        making: [],
        interests: [
          {
            kind: "organization",
            what: "Acme Robotics",
            level: "follow",
            shared: false,
            link: `${SITE}/organizations/acme`,
            until: "2027-03-01T00:00:00.000Z",
          },
        ],
      },
      focus: null,
    });
    expect(answer.person?.going).toHaveLength(5);
    expect(answer.person?.more).toBe(1);
    const text = personSummary(answer.person);
    expect(text).toContain(
      `- Going: Build night 1, 2026-12-21 at The Loft, bringing Koda (${SITE}/events/e1)`,
    );
    expect(text).toContain(
      `- Follows: Acme Robotics (${SITE}/organizations/acme)`,
    );
    expect(text).toContain("- 1 more: buffalo.account counts them all.");
    // Unread, or nothing said: no line at all.
    expect(
      nowAnswer({
        site: SITE,
        portfolio,
        handoffs: null,
        week: null,
        focus: null,
      }).person,
    ).toBeNull();
    expect(
      personSummary({ going: [], interests: [], making: [], more: 0 }),
    ).toBeNull();
  });

  it("counts what is new in their week since they last looked", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: null,
      week: {
        since: "2026-12-10T00:00:00.000Z",
        searches: [
          {
            rows: [
              { firstSeenAt: "2026-12-12T00:00:00.000Z" },
              { firstSeenAt: "2026-12-01T00:00:00.000Z" },
            ],
          },
        ],
        savedChanges: [
          { title: "Came down", change: "closed" },
          { title: "Can't tell", change: "unchecked" },
        ],
        applications: [],
      },
      focus: null,
    });
    expect(answer.week).toEqual({
      searches: 1,
      new: 1,
      savedChanges: 1,
      applications: 0,
    });
    expect(answer.next).toMatch(/1 new for their saved searches/u);
  });

  it("names how many goals it left out", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: {
        waiting: Array.from({ length: 10 }, (_, n) => ({ ask: `Ask ${n}` })),
      },
      week: null,
      focus: null,
    });
    expect(answer.goals).toHaveLength(7);
    expect(answer.next).toMatch(/^3 more goals are in play/u);
  });

  it("carries the cards their Projects screen shows, in its order, each with the call that acts on it", () => {
    const answer = nowAnswer({
      site: SITE,
      at: AT,
      portfolio,
      handoffs: null,
      week: null,
      focus: null,
      queue: {
        items: [
          {
            key: "handoff:h1",
            projectId: "p1",
            projectName: "Koda",
            holder: { kind: "you" },
            fact: "Approve: publish the pricing page",
            ageDays: 2,
            button: "Approve",
            link: `${SITE}/h/h1`,
            closesOn: null,
            act: { kind: "handoff", handoffId: "h1" },
          },
          {
            key: "need:p2",
            projectId: "p2",
            projectName: "Lathe",
            holder: { kind: "you" },
            fact: "Quiet 16 days",
            ageDays: 16,
            button: "Look",
            link: `${SITE}/b/ada/p2`,
            closesOn: "progress read from one of its sources",
            act: { kind: "look" },
          },
          {
            key: "source:p2:usage",
            projectId: "p2",
            projectName: "Lathe",
            holder: { kind: "agent", label: "Claude", whose: "you" },
            fact: "Nothing counts who uses it",
            ageDays: null,
            button: "Connect Plausible",
            link: `${SITE}/sources`,
            closesOn: "that source connected and read",
            act: { kind: "source", fills: ["analytics"] },
          },
          { key: "broken" },
        ],
      },
    });
    expect(answer.cards?.cards.map((card) => card.key)).toEqual([
      "handoff:h1",
      "need:p2",
      "source:p2:usage",
    ]);
    expect(answer.cards?.cards.map((card) => card.turn)).toEqual([
      "your-person",
      "your-person",
      "an-agent",
    ]);
    expect(answer.cards?.cards.map((card) => card.call)).toEqual([
      'buffalo.handoffs { handoffId: "h1" }',
      'buffalo.project { projectId: "p2" }',
      'buffalo.connect { projectId: "p2", connector: "plausible" }',
    ]);
    const said = cardsSummary(answer.cards) ?? "";
    expect(said).toContain("in the order they see them");
    expect(said).toContain(
      '1. Koda: Approve: publish the pricing page (your person\'s move, 2 days; their button says "Approve": https://buffaloprojects.com/h/h1).',
    );
    expect(said).toContain("Leaves on progress read from one of its sources.");
  });

  it("leaves the cards out when they could not be read, and says so when there are none", () => {
    const base = { site: SITE, at: AT, portfolio, handoffs: null, week: null };
    expect(nowAnswer({ ...base, focus: null }).cards).toBeNull();
    expect(
      cardsSummary(
        nowAnswer({ ...base, focus: null, queue: { items: [] } }).cards,
      ),
    ).toBe("Their Projects screen shows no card: nothing needs them there.");
  });
});
